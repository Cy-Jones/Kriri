const { Server } = require("socket.io");
const { verifyToken } = require("@clerk/express");
const db = require("./config/database");

let io;
const onlineClerkUsers = new Map(); // socketId -> clerkUserId

module.exports = {
  init: (httpServer, corsOrigin) => {
    io = new Server(httpServer, {
      cors: {
        origin: corsOrigin,
        credentials: true,
      },
    });

    io.use(async (socket, next) => {
      try {
        const token =
          socket.handshake.auth?.token ||
          socket.handshake.headers?.authorization?.replace("Bearer ", "");
        if (token) {
          try {
            const payload = await verifyToken(token, {
              secretKey: process.env.CLERK_SECRET_KEY,
            });
            socket.userId = payload.sub;
            socket.orgId = payload.org_id;
          } catch (tokErr) {
            console.warn("Socket auth handshake token invalid:", tokErr.message);
          }
        }
        next();
      } catch (err) {
        next(err);
      }
    });

    io.on("connection", (socket) => {
      console.log("Client connected:", socket.id);

      socket.on("join_workspace", async (data) => {
        let workspaceId = data;
        let token = null;
        if (typeof data === "object" && data !== null) {
          workspaceId = data.workspaceId;
          token = data.token;
        }

        if (!workspaceId) return;

        try {
          let clerkUserId = socket.userId;
          let tokenErrMessage = "";
          if (!clerkUserId && token) {
            try {
              const payload = await verifyToken(token, {
                secretKey: process.env.CLERK_SECRET_KEY,
              });
              clerkUserId = payload.sub;
              socket.userId = clerkUserId;
              socket.orgId = payload.org_id;
            } catch (err) {
              tokenErrMessage = err.message || "";
              console.warn(`Socket ${socket.id} invalid token on join_workspace:`, err.message);
            }
          }

          const wsRes = await db.query(
            "SELECT id, clerk_org_id FROM workspaces WHERE id::text = $1 OR clerk_org_id = $1",
            [String(workspaceId)],
          );
          if (wsRes.rows.length === 0) {
            console.warn(`Socket ${socket.id} denied access to unknown workspace ${workspaceId}`);
            socket.emit("workspace_join_rejected", {
              workspaceId,
              reason: "WORKSPACE_NOT_FOUND",
              message: "Workspace not found",
            });
            return;
          }
          const ws = wsRes.rows[0];

          // Authorization: client must have a verified user identity
          if (!clerkUserId) {
            console.warn(`Socket ${socket.id} unauthenticated join attempt rejected for workspace ${ws.id}`);
            const isExpired = tokenErrMessage.toLowerCase().includes("expired");
            socket.emit("workspace_join_rejected", {
              workspaceId: ws.id,
              reason: isExpired ? "TOKEN_EXPIRED" : "UNAUTHENTICATED",
              message: tokenErrMessage || "Authentication required to join workspace room",
            });
            return;
          }

          // Check membership in workspace_members or active Clerk org
          const isOrgMatch = Boolean(ws.clerk_org_id && socket.orgId === ws.clerk_org_id);
          let isAuthorized = isOrgMatch;

          if (!isAuthorized) {
            const memberRes = await db.query(
              `SELECT wm.role 
               FROM workspace_members wm 
               JOIN users u ON wm.user_id = u.id 
               WHERE wm.workspace_id = $1 AND u.clerk_user_id = $2`,
              [ws.id, clerkUserId],
            );
            isAuthorized = memberRes.rows.length > 0;
          }

          if (!isAuthorized) {
            console.warn(`Socket ${socket.id} (user ${clerkUserId}) unauthorized for workspace ${ws.id}`);
            socket.emit("workspace_join_rejected", {
              workspaceId: ws.id,
              reason: "FORBIDDEN",
              message: "User not authorized for this workspace",
            });
            return;
          }

          socket.join(`workspace_${ws.id}`);
          if (ws.clerk_org_id) {
            socket.join(`workspace_${ws.clerk_org_id}`);
          }
          onlineClerkUsers.set(socket.id, clerkUserId);
          db.query("UPDATE users SET last_seen_at = NOW() WHERE clerk_user_id = $1", [clerkUserId]).catch(() => {});
          socket.emit("workspace_joined", { workspaceId: ws.id });
          socket.to(`workspace_${ws.id}`).emit("member_presence", { clerkUserId, isOnline: true });
          console.log(`Socket ${socket.id} (user ${clerkUserId}) securely joined workspace_${ws.id}`);
        } catch (err) {
          console.error("Socket join_workspace error:", err);
        }
      });

      socket.on("leave_workspace", async (data) => {
        const workspaceId = typeof data === "object" && data !== null ? data.workspaceId : data;
        if (!workspaceId) return;
        try {
          const wsRes = await db.query(
            "SELECT id, clerk_org_id FROM workspaces WHERE id::text = $1 OR clerk_org_id = $1",
            [String(workspaceId)],
          );
          if (wsRes.rows.length > 0) {
            const ws = wsRes.rows[0];
            socket.leave(`workspace_${ws.id}`);
            if (ws.clerk_org_id) {
              socket.leave(`workspace_${ws.clerk_org_id}`);
            }
            console.log(`Socket ${socket.id} left workspace_${ws.id}`);
          }
        } catch (err) {
          console.error("Socket leave_workspace error:", err);
        }
      });

      socket.on("disconnecting", () => {
        const clerkUserId = onlineClerkUsers.get(socket.id);
        onlineClerkUsers.delete(socket.id);
        if (!clerkUserId) return;

        // Only mark user offline if no other tab/socket remains connected for them
        const stillOnline = Array.from(onlineClerkUsers.values()).includes(clerkUserId);
        if (!stillOnline) {
          db.query("UPDATE users SET last_seen_at = NOW() WHERE clerk_user_id = $1", [clerkUserId]).catch(() => {});
          const lastSeenAt = new Date().toISOString();
          for (const room of socket.rooms) {
            if (room.startsWith("workspace_")) {
              socket.to(room).emit("member_presence", {
                clerkUserId,
                isOnline: false,
                lastSeenAt,
              });
            }
          }
        }
      });

      socket.on("disconnect", () => {
        console.log("Client disconnected:", socket.id);
      });
    });

    return io;
  },
  getIO: () => {
    if (!io) {
      throw new Error("Socket.io not initialized!");
    }
    return io;
  },
  safeGetIO: () => {
    return io || null;
  },
  isClerkUserOnline: (clerkUserId) => {
    if (!clerkUserId) return false;
    for (const uid of onlineClerkUsers.values()) {
      if (uid === clerkUserId) return true;
    }
    return false;
  },
};
