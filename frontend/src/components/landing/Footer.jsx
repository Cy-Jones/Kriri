import { useNavigate } from "react-router-dom";
import { SiteFooter } from "@/registry/blocks/site-footer/site-footer";

export function Footer({
  variant = "columns",
  className,
  ...props
}) {
  const navigate = useNavigate();

  const brand = {
    name: "Kriri",
    hideName: true,
    href: "/",
    mark: (
      <img
        src="/brand/kriri-logo-dark-coral.svg"
        alt="kriri"
        className="h-5 w-auto transition-transform group-hover:scale-105"
      />
    ),
    bigMark: (
      <img src="/brand/kriri-logo-dark-coral.svg" alt="kriri" className="w-full h-auto block" />
    ),
  };

  const columns = [
    {
      title: "Product",
      links: [
        { label: "Features", href: "/features" },
        { label: "Integrations", href: "/integrations" },
        { label: "Pricing", href: "/pricing" },
        { label: "Changelog", href: "/changelog" },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "About", href: "/about" },
        { label: "Blog", href: "/blog" },
        { label: "Careers", href: "/careers" },
        { label: "Contact", href: "/contact" },
      ],
    },
  ];

  const legal = [
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
    { label: "Cookies", href: "/privacy#section-2" },
  ];

  const socials = [
    { label: "GitHub", href: "https://github.com", external: true },
  ];

  const handleNavigate = (link) => {
    if (!link?.href) return;
    if (link.external || link.href.startsWith("http")) {
      window.open(link.href, "_blank", "noopener,noreferrer");
    } else {
      navigate(link.href);
    }
  };

  return (
    <SiteFooter
      variant={variant}
      brand={brand}
      tagline="A collaborative workspace for real-time views. Built for teams who move fast."
      columns={columns}
      legal={legal}
      socials={socials}
      newsletter={null}
      status={null}
      year={2026}
      onNavigate={handleNavigate}
      className={className}
      {...props}
    />
  );
}

export default Footer;
