import type { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Coffee,
  Code,
  Download,
  FilePlus,
  FolderOpen,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Moon,
  Pilcrow,
  Printer,
  Redo2,
  Save,
  Strikethrough,
  Sun,
  Underline,
  Undo2,
} from "lucide-react";

import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "../components/ui/menubar";

interface DocumentEditorMenubarProps {
  editor: Editor | null;
  title: string;
  pageTheme: string;
  onSave: () => void;
  onThemeChange: (theme: string) => void;
  onOpenDocuments: () => void;
}

const THEMES = [
  { label: "Claro", value: "light", icon: Sun },
  { label: "Sépia", value: "sepia", icon: Coffee },
  { label: "Escuro", value: "dark", icon: Moon },
  { label: "Preto", value: "black", icon: Moon },
];

export default function DocumentEditorMenubar({
  editor,
  title,
  pageTheme,
  onSave,
  onThemeChange,
  onOpenDocuments,
}: DocumentEditorMenubarProps) {
  const safeFilename = (title.trim() || "documento").replace(/[^a-zA-Z0-9._\-() ]/g, "_");

  const setLink = () => {
    if (!editor) return;
    const previous = editor.getAttributes("link").href ?? "";
    const value = window.prompt("Endereço do link", previous);
    if (value === null) return;
    if (!value.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("invalid");
      editor.chain().focus().extendMarkRange("link").setLink({ href: parsed.href }).run();
    } catch {
      window.alert("Informe um endereço válido.");
    }
  };

  const addImage = () => {
    if (!editor) return;
    const value = window.prompt("Endereço da imagem");
    if (!value || !value.trim()) return;
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("invalid");
      editor.chain().focus().setImage({ src: parsed.href }).run();
    } catch {
      window.alert("Informe um endereço válido.");
    }
  };

  const exportHtml = () => {
    if (!editor) return;
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${safeFilename}</title></head><body>${editor.getHTML()}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${safeFilename}.html`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <Menubar className="sticky top-0 z-[60] w-full justify-start rounded-none border-b-0 border-x-0 border-t-0 bg-[var(--bg-app)]/95 px-3 py-1.5 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.7)] backdrop-blur-xl">
      <MenubarMenu>
        <MenubarTrigger>Arquivo</MenubarTrigger>
        <MenubarContent>
          <MenubarItem onSelect={onOpenDocuments}>
            <FilePlus /> Novo documento
          </MenubarItem>
          <MenubarItem onSelect={onOpenDocuments}>
            <FolderOpen /> Abrir documentos
          </MenubarItem>
          <MenubarSeparator />
          <MenubarItem onSelect={onSave}>
            <Save /> Salvar <MenubarShortcut>Ctrl+S</MenubarShortcut>
          </MenubarItem>
          <MenubarItem onSelect={exportHtml} disabled={!editor}>
            <Download /> Exportar HTML
          </MenubarItem>
          <MenubarItem onSelect={() => window.print()}>
            <Printer /> Imprimir <MenubarShortcut>Ctrl+P</MenubarShortcut>
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>

      <MenubarMenu>
        <MenubarTrigger>Editar</MenubarTrigger>
        <MenubarContent>
          <MenubarItem
            onSelect={() => editor?.chain().focus().undo().run()}
            disabled={!editor?.can().undo()}
          >
            <Undo2 /> Desfazer <MenubarShortcut>Ctrl+Z</MenubarShortcut>
          </MenubarItem>
          <MenubarItem
            onSelect={() => editor?.chain().focus().redo().run()}
            disabled={!editor?.can().redo()}
          >
            <Redo2 /> Refazer <MenubarShortcut>Ctrl+Y</MenubarShortcut>
          </MenubarItem>
          <MenubarSeparator />
          <MenubarItem onSelect={() => editor?.chain().focus().selectAll().run()}>
            Selecionar tudo <MenubarShortcut>Ctrl+A</MenubarShortcut>
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>

      <MenubarMenu>
        <MenubarTrigger>Inserir</MenubarTrigger>
        <MenubarContent>
          <MenubarItem onSelect={setLink} disabled={!editor}>
            <Link2 /> Link
          </MenubarItem>
          <MenubarItem onSelect={addImage} disabled={!editor}>
            <ImagePlus /> Imagem
          </MenubarItem>
          <MenubarItem
            onSelect={() => editor?.chain().focus().setHorizontalRule().run()}
            disabled={!editor}
          >
            <Minus /> Linha horizontal
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>

      <MenubarMenu>
        <MenubarTrigger>Formatar</MenubarTrigger>
        <MenubarContent>
          <MenubarSub>
            <MenubarSubTrigger>Estilo</MenubarSubTrigger>
            <MenubarSubContent>
              <MenubarItem onSelect={() => editor?.chain().focus().setParagraph().run()}>
                <Pilcrow /> Texto normal
              </MenubarItem>
              <MenubarItem onSelect={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>
                <Heading1 /> Título 1
              </MenubarItem>
              <MenubarItem onSelect={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>
                <Heading2 /> Título 2
              </MenubarItem>
              <MenubarItem onSelect={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>
                <Heading3 /> Título 3
              </MenubarItem>
            </MenubarSubContent>
          </MenubarSub>
          <MenubarSeparator />
          <MenubarItem onSelect={() => editor?.chain().focus().toggleBold().run()}>
            <Bold /> Negrito <MenubarShortcut>Ctrl+B</MenubarShortcut>
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().toggleItalic().run()}>
            <Italic /> Itálico <MenubarShortcut>Ctrl+I</MenubarShortcut>
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().toggleUnderline().run()}>
            <Underline /> Sublinhado <MenubarShortcut>Ctrl+U</MenubarShortcut>
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().toggleStrike().run()}>
            <Strikethrough /> Riscado
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().toggleCode().run()}>
            <Code /> Código
          </MenubarItem>
          <MenubarSeparator />
          <MenubarItem onSelect={() => editor?.chain().focus().toggleBulletList().run()}>
            <List /> Lista com marcadores
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().toggleOrderedList().run()}>
            <ListOrdered /> Lista numerada
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().toggleTaskList().run()}>
            <ListChecks /> Lista de tarefas
          </MenubarItem>
          <MenubarSeparator />
          <MenubarItem onSelect={() => editor?.chain().focus().setTextAlign("left").run()}>
            <AlignLeft /> Alinhar à esquerda
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().setTextAlign("center").run()}>
            <AlignCenter /> Centralizar
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().setTextAlign("right").run()}>
            <AlignRight /> Alinhar à direita
          </MenubarItem>
          <MenubarItem onSelect={() => editor?.chain().focus().setTextAlign("justify").run()}>
            <AlignJustify /> Justificar
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>

      <MenubarMenu>
        <MenubarTrigger>Exibir</MenubarTrigger>
        <MenubarContent>
          <MenubarRadioGroup value={pageTheme} onValueChange={onThemeChange}>
            {THEMES.map(({ label, value, icon: Icon }) => (
              <MenubarRadioItem key={value} value={value}>
                <Icon /> {label}
              </MenubarRadioItem>
            ))}
          </MenubarRadioGroup>
        </MenubarContent>
      </MenubarMenu>
    </Menubar>
  );
}
