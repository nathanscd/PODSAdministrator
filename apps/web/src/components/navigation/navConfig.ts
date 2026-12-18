import type { LucideIcon } from "lucide-react";
import {
  BarChart2,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Home,
  Layout as LayoutIcon,
  ListTodo,
  Search,
} from "lucide-react";

export type AppNavItem = {
  id: string;
  to: string;
  label: string;
  icon: LucideIcon;
  description?: string;
};

export type AppNavSection = {
  id: string;
  label: string;
  items: AppNavItem[];
};

export const APP_NAV_SECTIONS: AppNavSection[] = [
  {
    id: "main",
    label: "Principal",
    items: [
      { id: "home", to: "/", label: "Início", icon: Home, description: "Visão geral" },
      { id: "tasks", to: "/task-tracker", label: "Gerenciador de tarefas", icon: ListTodo, description: "Acompanhamento" },
    ],
  },
  {
    id: "work",
    label: "Trabalho",
    items: [
      { id: "pages", to: "/documentos", label: "Documentos", icon: FileText, description: "Documentos e páginas" },
      { id: "planilhas", to: "/planilhas", label: "Planilhas", icon: FileSpreadsheet, description: "PLanilhas" },
      { id: "todo", to: "/todo", label: "Quadros", icon: CheckSquare, description: "Quadros e tarefas" },
      { id: "opps", to: "/opportunities", label: "Oportunidades", icon: BarChart2, description: "Pipeline comercial" },
    ],
  },
  {
    id: "insights",
    label: "Análises",
    items: [
      { id: "compare", to: "/comparacao", label: "Comparação de planilhas", icon: FileSpreadsheet, description: "Compare dados" },
      { id: "reports", to: "/reports", label: "Relatórios", icon: LayoutIcon, description: "Indicadores" },
      { id: "search", to: "/pesquisas", label: "Pesquisa e notícias", icon: Search, description: "Descoberta de dados" },
      { id: "documents", to: "/documents", label: "Arquivos conectados", icon: FolderOpen, description: "Arquivos externos" },
    ],
  },
];

export const APP_NAV_ITEMS = APP_NAV_SECTIONS.flatMap((section) => section.items);
