import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Cloud,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  FolderOpen,
  Grid2X2,
  Home,
  LayoutList,
  Columns3,
  Images,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Upload,
  Download,
} from "lucide-react";

import PageTransition from "../components/PageTransition";
import { useTitle } from "../hooks/useTitle";
import {
  documentErrorMessage,
  type DocumentEntry,
  type DocumentListResult,
} from "../core/services/DocumentStorageService";
import {
  downloadRemoteFile,
  listDocuments,
  uploadRemoteFile,
} from "../services/sharepointDocumentsApi";
import { Alert, AlertDescription, AlertTitle } from "../components/ui/alert";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { ButtonGroup } from "../components/ui/button-group";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "../components/ui/breadcrumb";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../components/ui/empty";
import { Input } from "../components/ui/input";
import { Separator } from "../components/ui/separator";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../components/ui/sheet";
import { Skeleton } from "../components/ui/skeleton";

 type ViewMode = "grid" | "list" | "columns" | "gallery";
 type SortKey = "name-asc" | "name-desc" | "modified-desc" | "size-desc";

 interface DocumentParams {
   siteId?: string;
   driveId?: string;
   parentId?: string;
 }

 interface Crumb {
   id: string;
   name: string;
   params: DocumentParams;
 }

 const ROOT_CRUMB: Crumb = { id: "root", name: "Sites", params: {} };

 const VIEW_OPTIONS: Array<{ value: ViewMode; label: string; icon: ReactNode }> = [
   { value: "grid", label: "Ícones", icon: <Grid2X2 size={15} /> },
   { value: "list", label: "Lista", icon: <LayoutList size={15} /> },
   { value: "columns", label: "Colunas", icon: <Columns3 size={15} /> },
   { value: "gallery", label: "Galeria", icon: <Images size={15} /> },
 ];

 const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
   { value: "name-asc", label: "Nome (A–Z)" },
   { value: "name-desc", label: "Nome (Z–A)" },
   { value: "modified-desc", label: "Modificação recente" },
   { value: "size-desc", label: "Maior tamanho" },
 ];

 function formatBytes(value: number | null): string {
   if (value === null) return "—";
   if (value < 1024) return `${value} B`;
   const units = ["KB", "MB", "GB"];
   let current = value / 1024;
   let index = 0;
   while (current >= 1024 && index < units.length - 1) {
     current /= 1024;
     index += 1;
   }
   return `${current.toFixed(current >= 10 ? 0 : 1)} ${units[index]}`;
 }

 function formatDate(value: string | null): string {
   if (!value) return "—";
   const date = new Date(value);
   if (Number.isNaN(date.getTime())) return "—";
   return new Intl.DateTimeFormat("pt-BR", {
     day: "2-digit",
     month: "short",
     year: "numeric",
     hour: "2-digit",
     minute: "2-digit",
   }).format(date);
 }

 function connectionLabel(status: string | null): string {
   if (status === "connected") return "Conectado";
   if (status === "problems") return "Reconexão necessária";
   if (status === "syncing") return "Sincronizando";
   if (status === "disabled") return "Desativado";
   if (status === "disconnected") return "Desconectado";
   return "Sem conexão";
 }

 function fileIcon(item: DocumentEntry, size = 20): ReactNode {
   if (item.kind === "folder") {
     return item.siteId && !item.driveId ? <Server size={size} /> : <Folder size={size} />;
   }
   const mime = item.mimeType ?? "";
   const extension = item.name.split(".").pop()?.toLowerCase() ?? "";
   if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp"].includes(extension)) {
     return <FileImage size={size} />;
   }
   if (mime.startsWith("video/") || ["mp4", "mov", "avi"].includes(extension)) {
     return <FileVideo size={size} />;
   }
   if (mime.startsWith("audio/") || ["mp3", "wav", "m4a"].includes(extension)) {
     return <FileAudio size={size} />;
   }
   if (["xls", "xlsx", "csv"].includes(extension)) {
     return <FileSpreadsheet size={size} />;
   }
   if (["zip", "rar", "7z"].includes(extension)) {
     return <FileArchive size={size} />;
   }
   if (["ts", "tsx", "js", "jsx", "json", "py", "sql"].includes(extension)) {
     return <FileCode2 size={size} />;
   }
   return <FileText size={size} />;
 }

 function iconTone(item: DocumentEntry): string {
   if (item.kind === "folder") return "bg-sky-500/12 text-sky-500";
   const mime = item.mimeType ?? "";
   if (mime.startsWith("image/")) return "bg-violet-500/12 text-violet-500";
   if (mime.startsWith("video/") || mime.startsWith("audio/")) return "bg-rose-500/12 text-rose-500";
   if (mime.includes("spreadsheet") || mime.includes("excel")) return "bg-emerald-500/12 text-emerald-500";
   if (mime === "application/pdf") return "bg-orange-500/12 text-orange-500";
   return "bg-[var(--border-color)] text-[var(--text-secondary)]";
 }

 function DetailRow({ label, value }: { label: string; value: ReactNode }) {
   return (
     <div className="grid grid-cols-[96px_1fr] gap-3 py-2 text-xs">
       <span className="text-[var(--text-secondary)]">{label}</span>
       <span className="break-words text-[var(--text-primary)]">{value}</span>
     </div>
   );
 }

 export default function DocumentsPage() {
   useTitle("Documentos - PODS Administrator");

   const [params, setParams] = useState<DocumentParams>({});
   const [crumbs, setCrumbs] = useState<Crumb[]>([ROOT_CRUMB]);
   const [searchInput, setSearchInput] = useState("");
   const [search, setSearch] = useState("");
   const [sortBy, setSortBy] = useState<SortKey>("name-asc");
   const [view, setView] = useState<ViewMode>("grid");
   const [data, setData] = useState<DocumentListResult | null>(null);
   const [loading, setLoading] = useState(true);
   const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [details, setDetails] = useState<DocumentEntry | null>(null);
    const [uploading, setUploading] = useState(false);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);


   useEffect(() => {
     const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
     return () => window.clearTimeout(timer);
   }, [searchInput]);

   useEffect(() => {
     let cancelled = false;
     setLoading(true);
     setError(null);

     listDocuments({ ...params, query: search || undefined })
       .then((result) => {
         if (!cancelled) setData(result);
       })
       .catch((requestError: unknown) => {
         if (cancelled) return;
         setData(null);
         setError(
           requestError instanceof Error
             ? requestError.message
             : documentErrorMessage("request_failed"),
         );
       })
       .finally(() => {
         if (!cancelled) setLoading(false);
       });

     return () => {
       cancelled = true;
     };
   }, [params.siteId, params.driveId, params.parentId, search, reloadKey]);

   const items = useMemo(() => {
     const current = [...(data?.items ?? [])];
     current.sort((left, right) => {
       if (sortBy === "modified-desc") {
         return (right.modifiedAt ?? "").localeCompare(left.modifiedAt ?? "");
       }
       if (sortBy === "size-desc") {
         return (right.sizeBytes ?? 0) - (left.sizeBytes ?? 0);
       }
       const comparison = left.name.localeCompare(right.name, "pt-BR");
       return sortBy === "name-asc" ? comparison : -comparison;
     });
     return current;
   }, [data, sortBy]);

   const connected = data?.connection.status === "connected";
   const canSearch = Boolean(params.driveId);

   function navigateTo(nextParams: DocumentParams, name: string, id: string) {
     setParams(nextParams);
     setCrumbs((current) => [...current, { id, name, params: nextParams }]);
     setSearchInput("");
     setSearch("");
     setDetails(null);
   }

   function openItem(item: DocumentEntry) {
     if (item.kind === "file") {
       setDetails(item);
       return;
     }
     if (!params.siteId) {
       navigateTo({ siteId: item.siteId ?? item.id }, item.name, item.id);
       return;
     }
     if (!params.driveId) {
       navigateTo(
         { siteId: item.siteId ?? params.siteId, driveId: item.driveId ?? item.id },
         item.name,
         item.id,
       );
       return;
     }
     navigateTo({ ...params, parentId: item.id }, item.name, item.id);
   }

   function goToCrumb(index: number) {
     const crumb = crumbs[index];
     if (!crumb) return;
     setParams(crumb.params);
     setCrumbs((current) => current.slice(0, index + 1));
     setSearchInput("");
     setSearch("");
   }

   function goHome() {
     setParams({});
     setCrumbs([ROOT_CRUMB]);
     setSearchInput("");
     setSearch("");
   }

   function goBack() {
     if (crumbs.length <= 1) return;
     goToCrumb(crumbs.length - 2);
   }

    function openExternal(url: string | null | undefined) {
      if (!url) return;
      window.open(url, "_blank", "noopener,noreferrer");
    }

    async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      setUploading(true);
      setActionError(null);
      try {
        const item = await uploadRemoteFile(file);
        setDetails(item);
        setReloadKey((value) => value + 1);
      } catch (requestError) {
        setActionError(
          requestError instanceof Error
            ? requestError.message
            : documentErrorMessage("request_failed"),
        );
      } finally {
        setUploading(false);
      }
    }

    async function handleDownload(item: DocumentEntry) {
      setDownloadingId(item.id);
      setActionError(null);
      try {
        await downloadRemoteFile(item);
      } catch (requestError) {
        setActionError(
          requestError instanceof Error
            ? requestError.message
            : documentErrorMessage("request_failed"),
        );
      } finally {
        setDownloadingId(null);
      }
    }

    function renderItemButton(item: DocumentEntry, children: ReactNode, className: string) {
     return (
       <Button
         key={item.id}
         type="button"
         variant="ghost"
         onClick={() => openItem(item)}
         className={className}
         title={item.name}
       >
         {children}
       </Button>
     );
   }

   function renderGrid() {
     return (
       <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6">
         {items.map((item) =>
           renderItemButton(
             item,
             <div className="flex h-full w-full flex-col items-center gap-2 rounded-2xl px-3 py-4 text-center">
               <span className={`flex size-14 items-center justify-center rounded-2xl ${iconTone(item)}`}>
                 {fileIcon(item, 26)}
               </span>
               <span className="line-clamp-2 text-xs font-medium text-[var(--text-primary)]">{item.name}</span>
               <span className="text-[10px] text-[var(--text-secondary)]">
                 {item.kind === "folder" ? "Pasta" : formatBytes(item.sizeBytes)}
               </span>
             </div>,
             "h-auto min-h-32 justify-start whitespace-normal border border-[var(--border-color)] bg-[var(--glass-bg)] p-0 hover:border-[var(--accent-color)] hover:bg-[var(--accent-color)]/5",
           ),
         )}
       </div>
     );
   }

   function renderList() {
     return (
       <div className="overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--glass-bg)]">
         <div className="hidden grid-cols-[minmax(220px,1fr)_110px_130px_150px] gap-3 border-b border-[var(--border-color)] px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] md:grid">
           <span>Nome</span>
           <span>Tamanho</span>
           <span>Modificado</span>
           <span>Origem</span>
         </div>
         {items.map((item) =>
           renderItemButton(
             item,
             <div className="grid w-full grid-cols-1 items-center gap-2 text-left md:grid-cols-[minmax(220px,1fr)_110px_130px_150px] md:gap-3">
               <span className="flex min-w-0 items-center gap-3">
                 <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${iconTone(item)}`}>
                   {fileIcon(item)}
                 </span>
                 <span className="truncate text-xs font-medium text-[var(--text-primary)]">{item.name}</span>
               </span>
               <span className="text-[11px] text-[var(--text-secondary)]">{formatBytes(item.sizeBytes)}</span>
               <span className="text-[11px] text-[var(--text-secondary)]">{formatDate(item.modifiedAt)}</span>
               <Badge variant="outline" className="w-fit">SharePoint</Badge>
             </div>,
             "h-auto w-full justify-start whitespace-normal rounded-none border-0 bg-transparent px-4 py-3 hover:bg-[var(--accent-color)]/5",
           ),
         )}
       </div>
     );
   }

   function renderColumns() {
     const folders = items.filter((item) => item.kind === "folder");
     const files = items.filter((item) => item.kind === "file");
     return (
       <div className="grid min-h-80 gap-3 lg:grid-cols-2">
         <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--glass-bg)] p-3">
           <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
             Pastas e bibliotecas
           </p>
           <div className="flex flex-col gap-1">
             {folders.map((item) =>
               renderItemButton(
                 item,
                 <span className="flex w-full items-center gap-2 text-left">
                   <span className={`flex size-7 items-center justify-center rounded-lg ${iconTone(item)}`}>
                     {fileIcon(item)}
                   </span>
                   <span className="truncate text-xs">{item.name}</span>
                   <ChevronRight size={13} className="ml-auto text-[var(--text-secondary)]" />
                 </span>,
                 "h-9 w-full justify-start",
               ),
             )}
             {folders.length === 0 && (
               <p className="px-1 py-3 text-xs text-[var(--text-secondary)]">Nenhuma pasta neste nível.</p>
             )}
           </div>
         </div>
         <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--glass-bg)] p-3">
           <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
             Arquivos
           </p>
           <div className="flex flex-col gap-1">
             {files.map((item) =>
               renderItemButton(
                 item,
                 <span className="flex w-full items-center gap-2 text-left">
                   <span className={`flex size-7 items-center justify-center rounded-lg ${iconTone(item)}`}>
                     {fileIcon(item)}
                   </span>
                   <span className="truncate text-xs">{item.name}</span>
                   <span className="ml-auto text-[10px] text-[var(--text-secondary)]">
                     {formatBytes(item.sizeBytes)}
                   </span>
                 </span>,
                 "h-9 w-full justify-start",
               ),
             )}
             {files.length === 0 && (
               <p className="px-1 py-3 text-xs text-[var(--text-secondary)]">Nenhum arquivo neste nível.</p>
             )}
           </div>
         </div>
       </div>
     );
   }

   function renderGallery() {
     return (
       <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
         {items.map((item) =>
           renderItemButton(
             item,
             <div className="flex w-full flex-col gap-2 text-left">
               <span className={`flex h-28 items-center justify-center rounded-xl ${iconTone(item)}`}>
                 {fileIcon(item, 44)}
               </span>
               <span className="truncate text-xs font-medium">{item.name}</span>
               <span className="text-[10px] text-[var(--text-secondary)]">
                 {item.kind === "folder" ? "Pasta" : item.mimeType ?? "Arquivo"}
               </span>
             </div>,
             "h-auto justify-start whitespace-normal border border-[var(--border-color)] bg-[var(--glass-bg)] p-3",
           ),
         )}
       </div>
     );
   }

   return (
     <PageTransition>
       <div className="flex h-full min-h-0 flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
         <div className="flex min-h-0 flex-1">
           <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border-color)] bg-[var(--glass-bg)] p-4 backdrop-blur-2xl lg:flex">
             <div className="mb-5 flex items-center gap-3 px-1">
               <span className="flex size-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
                 <Cloud size={19} />
               </span>
               <div>
                 <p className="text-sm font-semibold">Documentos</p>
                 <p className="text-[10px] text-[var(--text-secondary)]">Leitura delegada</p>
               </div>
             </div>

             <Button
               type="button"
               variant="secondary"
               onClick={goHome}
               className="h-9 w-full justify-start"
             >
               <FolderOpen size={15} /> SharePoint
             </Button>

             <div className="mt-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-3">
               <div className="flex items-center justify-between gap-2">
                 <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                   Conexão
                 </span>
                 <Badge variant={connected ? "default" : "outline"}>
                   {connectionLabel(data?.connection.status ?? null)}
                 </Badge>
               </div>
               {data?.connection.accountEmail && (
                 <p className="mt-2 truncate text-[11px] text-[var(--text-secondary)]">
                   {data.connection.accountEmail}
                 </p>
               )}
             </div>
           </aside>

           <main className="flex min-w-0 flex-1 flex-col">
             <header className="border-b border-[var(--border-color)] bg-[var(--glass-bg)] px-4 py-3 backdrop-blur-2xl">
               <div className="flex flex-wrap items-center gap-2">
                 <ButtonGroup>
                   <Button
                     type="button"
                     variant="outline"
                     size="icon-sm"
                     onClick={goHome}
                     title="Todos os sites"
                   >
                     <Home size={15} />
                   </Button>
                   <Button
                     type="button"
                     variant="outline"
                     size="icon-sm"
                     onClick={goBack}
                     disabled={crumbs.length <= 1}
                     title="Voltar"
                   >
                     <ArrowLeft size={15} />
                   </Button>
                 </ButtonGroup>

                 <Breadcrumb className="min-w-0 flex-1">
                   <BreadcrumbList>
                     {crumbs.map((crumb, index) => (
                       <BreadcrumbItem key={`${crumb.id}-${index}`}>
                         {index > 0 && <BreadcrumbSeparator />}
                         <Button
                           type="button"
                           variant="ghost"
                           size="xs"
                           onClick={() => goToCrumb(index)}
                           className="max-w-40 truncate"
                         >
                           {crumb.name}
                         </Button>
                       </BreadcrumbItem>
                     ))}
                   </BreadcrumbList>
                 </Breadcrumb>

                 <div className="flex flex-wrap items-center gap-2">
                   {canSearch && (
                     <div className="relative w-56">
                       <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
                       <Input
                         value={searchInput}
                         onChange={(event) => setSearchInput(event.target.value)}
                         placeholder="Buscar nesta biblioteca"
                         className="pl-9"
                       />
                     </div>
                   )}

                   <Select
                     items={SORT_OPTIONS}
                     value={sortBy}
                     onValueChange={(value) => {
                       if (value) setSortBy(value as SortKey);
                     }}
                   >
                     <SelectTrigger size="sm" className="w-44">
                       <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                       <SelectGroup>
                         {SORT_OPTIONS.map((option) => (
                           <SelectItem key={option.value} value={option.value}>
                             {option.label}
                           </SelectItem>
                         ))}
                       </SelectGroup>
                     </SelectContent>
                   </Select>

                   <ButtonGroup>
                     {VIEW_OPTIONS.map((option) => (
                       <Button
                         key={option.value}
                         type="button"
                         variant={view === option.value ? "secondary" : "ghost"}
                         size="icon-sm"
                         aria-pressed={view === option.value}
                         onClick={() => setView(option.value)}
                         title={option.label}
                       >
                         {option.icon}
                       </Button>
                     ))}
                   </ButtonGroup>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setReloadKey((value) => value + 1)}
                      disabled={loading}
                      title="Atualizar"
                    >
                      <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                    </Button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={handleUpload}
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={!connected || uploading}
                      title="Enviar arquivo"
                    >
                      <Upload size={15} />
                      {uploading ? "Enviando..." : "Enviar"}
                    </Button>

                 </div>
               </div>
             </header>

             <div className="min-h-0 flex-1 overflow-auto p-4">
               {error && (
                 <Alert variant="destructive" className="mb-4">
                   <AlertTitle>Não foi possível carregar</AlertTitle>
                   <AlertDescription className="flex items-center justify-between gap-3">
                     <span>{error}</span>
                     <Button
                       type="button"
                       variant="outline"
                       size="sm"
                       onClick={() => setReloadKey((value) => value + 1)}
                     >
                       Tentar novamente
                     </Button>
                   </AlertDescription>
                 </Alert>
               )}

                {actionError && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertTitle>Falha na ação</AlertTitle>
                    <AlertDescription>{actionError}</AlertDescription>
                  </Alert>
                )}

                {!error && data && !connected && (

                 <Alert className="mb-4">
                   <ShieldCheck />
                   <AlertTitle>Conexão Microsoft necessária</AlertTitle>
                   <AlertDescription>
                     Conecte sua conta em Configurações → Integrações para visualizar sites, bibliotecas e documentos do SharePoint.
                   </AlertDescription>
                 </Alert>
               )}

               {loading && !data && (
                 <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                   {Array.from({ length: 10 }, (_, index) => (
                     <Skeleton key={index} className="h-32 rounded-2xl" />
                   ))}
                 </div>
               )}

               {!loading && connected && items.length === 0 && (
                 <Empty className="min-h-80 border border-[var(--border-color)] bg-[var(--glass-bg)]">
                   <EmptyHeader>
                     <EmptyMedia variant="icon"><FolderOpen /></EmptyMedia>
                     <EmptyTitle>Nenhum item encontrado</EmptyTitle>
                     <EmptyDescription>
                       {search
                         ? "A busca não retornou resultados nesta biblioteca."
                         : "Esta pasta ou biblioteca está vazia."}
                     </EmptyDescription>
                   </EmptyHeader>
                 </Empty>
               )}

               {!loading && connected && items.length > 0 && (
                 <>
                   {view === "grid" && renderGrid()}
                   {view === "list" && renderList()}
                   {view === "columns" && renderColumns()}
                   {view === "gallery" && renderGallery()}
                 </>
               )}
             </div>

             <footer className="flex items-center justify-between border-t border-[var(--border-color)] px-4 py-2 text-[10px] text-[var(--text-secondary)]">
               <span>SharePoint · permissões delegadas</span>
               <span>{items.length} {items.length === 1 ? "item" : "itens"}</span>
             </footer>
           </main>
         </div>

         <Sheet open={details !== null} onOpenChange={(open) => { if (!open) setDetails(null); }}>
           {details && (
             <SheetContent>
               <SheetHeader>
                 <div className="flex items-center gap-3 pr-8">
                   <span className={`flex size-10 items-center justify-center rounded-xl ${iconTone(details)}`}>
                     {fileIcon(details, 20)}
                   </span>
                   <div className="min-w-0">
                     <SheetTitle className="truncate">{details.name}</SheetTitle>
                     <SheetDescription>Propriedades do item</SheetDescription>
                   </div>
                 </div>
               </SheetHeader>
               <Separator />
               <div className="px-4 pb-4">
                 <DetailRow label="Origem" value={<Badge variant="outline">SharePoint</Badge>} />
                 <DetailRow label="Tipo" value={details.mimeType ?? (details.kind === "folder" ? "Pasta" : "Arquivo")} />
                 <DetailRow label="Tamanho" value={formatBytes(details.sizeBytes)} />
                 <DetailRow label="Modificado" value={formatDate(details.modifiedAt)} />
                 <DetailRow label="Criado" value={formatDate(details.createdAt)} />
                 <DetailRow label="Autor" value={details.createdBy ?? "—"} />
                 <DetailRow label="eTag" value={details.eTag ?? "—"} />
                 <DetailRow label="ID" value={details.id} />
                  <div className="mt-4 flex flex-col gap-2">
                    {details.kind === "file" && details.driveId && (
                      <Button
                        type="button"
                        className="w-full"
                        onClick={() => handleDownload(details)}
                        disabled={downloadingId === details.id}
                      >
                        <Download size={15} />
                        {downloadingId === details.id ? "Baixando..." : "Baixar arquivo"}
                      </Button>
                    )}
                    {details.webUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => openExternal(details.webUrl)}
                      >
                        Abrir no SharePoint
                      </Button>
                    )}
                  </div>

               </div>
             </SheetContent>
           )}
         </Sheet>
       </div>
     </PageTransition>
   );
 }
