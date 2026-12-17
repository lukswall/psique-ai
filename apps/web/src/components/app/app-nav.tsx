"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Mail,
  Settings,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AppNavProps {
  isAdmin: boolean;
  hasOrganization: boolean;
}

const upcomingLinks = [{ label: "Documentos", icon: FileText }];

export function AppNav({ isAdmin, hasOrganization }: AppNavProps) {
  const pathname = usePathname();

  const links = [
    { href: "/app", label: "Visão geral", icon: LayoutDashboard, exact: true },
    ...(hasOrganization
      ? [
          { href: "/app/patients", label: "Pacientes", icon: Users, exact: false },
          {
            href: "/app/assessments",
            label: "Correção de testes",
            icon: ClipboardCheck,
            exact: false,
          },
          {
            href: "/app/settings/organization",
            label: "Organização",
            icon: Building2,
            exact: false,
          },
        ]
      : []),
    ...(isAdmin ? [{ href: "/app/invites", label: "Convites", icon: Mail, exact: false }] : []),
  ];

  return (
    <nav aria-label="Navegação da aplicação" className="flex flex-col gap-1">
      {links.map((link) => {
        const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <link.icon aria-hidden="true" className="size-4 shrink-0" />
            {link.label}
          </Link>
        );
      })}

      <div className="my-2 border-t" />

      {upcomingLinks.map((link) => (
        <span
          key={link.label}
          aria-disabled="true"
          className="flex cursor-not-allowed items-center justify-between gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground/60"
        >
          <span className="flex items-center gap-3">
            <link.icon aria-hidden="true" className="size-4 shrink-0" />
            {link.label}
          </span>
          <Badge variant="outline" className="text-[10px] font-normal">
            em breve
          </Badge>
        </span>
      ))}

      <div className="my-2 border-t" />

      <span
        aria-disabled="true"
        className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground/60"
      >
        <Settings aria-hidden="true" className="size-4 shrink-0" />
        Preferências
      </span>
    </nav>
  );
}
