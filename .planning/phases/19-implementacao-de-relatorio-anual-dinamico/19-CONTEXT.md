# Phase 19: Implementação de Relatório Anual Dinâmico — Context

**Gathered:** 2026-12-07
**Status:** Ready for planning

<domain>
## Phase Boundary

Esta phase entrega um relatório executivo anual dinâmico, em formato A4 retrato, focado no desempenho de 2026 com uma comparação final contra 2025. O relatório utiliza dados reais de oportunidades da coleção `opportunities` no Firestore, integrado à arquitetura existente do PODS Administrator.

O relatório refatora a rota existente `/AMIWinLossReport` (página `AMIWinLossReport.tsx`, hook `useAMIReport.ts`, componentes em `components/Report/`) em vez de criar nova rota. A rota permanece `/AMIWinLossReport` mas o conteúdo passa a ser o Relatório Anual Dinâmico (2026 + comparação 2025).

Não entrega: nova rota, nova coleção Firestore, novo backend, autenticação adicional, SCP como métrica, ou qualquer funcionalidade fora do escopo de relatório anual de oportunidades.
</domain>

<decisions>
## Implementation Decisions

### D-01: Entry point — refatorar rota existente
**Decisão:** Usar a rota existente `/AMIWinLossReport` em vez de criar nova rota. Refatorar `apps/web/src/pages/AMIWinLossReport.tsx`, `apps/web/src/hooks/useAMIReport.ts` e `apps/web/src/components/Report/*` para entregar o Relatório Anual Dinâmico.
**Reversibilidade:** costly — altera rota publicada e navegação existente (Header, AppSidebar, Reports.tsx).
**Justificativa:** O usuário instruiu explicitamente a inspeção e refatoração de tudo que pertence à rota `/AMIWinLossReport`.

### D-02: Regra de pertencimento ao ano — yearStart == ano
**Decisão:** Uma oportunidade pertence ao ano `ano` se `yearStart == ano` (Opção B). Sem duplicação entre anos. Uma oportunidade com yearStart=2026 aparece apenas em 2026, mesmo que yearEnd=2027.
**Reversibilidade:** costly — afeta todos os cálculos de métricas, gráficos e a tabela comparativa 2025 x 2026.
**Justificativa:** Decisão do usuário na discussão de Phase 19. A criação de novas oportunidades já define `yearStart = anoAtual` e `yearEnd = anoAtual + 1` (useOpportunities.ts:69-70).

### D-03: SCP excluído
**Decisão:** O campo `scp` (number, default 0) é excluído completamente do relatório. Nenhum card de pipeline comercial por SCP, nenhuma classificação por SCP, nenhum gráfico de SCP.
**Reversibilidade:** reversible — pode ser adicionado posteriormente se o significado for confirmado.
**Justificativa:** Decisão do usuário — SCP não entra no relatório sob nenhuma forma de classificação entre oportunidades.

### D-04: Classificação Win/Loss/Open
**Decisão:** Reutilizar a lógica existente de `useAMIReport.ts` (isWin/isLoss/isOpen) baseada em substring match de `businessStages` e `status`:
- isWin: contém 'post sales', 'pós-venda', 'pós venda', 'won', 'ganho', 'bom', 'good'
- isLoss: contém 'archived', 'arquivo', 'lost', 'perdido', 'cancel', 'ruim', 'bad'
- isOpen: não é win nem loss
**Reversibilidade:** costly — altera a semântica de fechamento comercial usada por todos os indicadores.
**Justificativa:** Padrão já estabelecido no sistema (useAMIReport.ts:102-114), consistente com o relatório existente.

### D-05: Campos usados e seus significados
**Decisão:** Todos os campos do modelo `Opportunity` (shared/types/crm/index.ts) são mapeados:
- `description`, `utility`, `product`, `kam`, `businessStages`, `priority`, `progress`, `lastCustomerDiscussion`, `country`, `ecosystem`, `competitors`, `status`, `homologated`, `remember`, `reasonWinLoss`, `quantity`, `yearStart`, `yearEnd`
- `competitors` é string (default ''). Não dividir ou normalizar strings arbitrariamente — contar oportunidades onde cada concorrente aparece como substring.
- `lastCustomerDiscussion` é string ISO date. Usar para cálculo de dias desde última discussão.
- `progress` é number 0-100 (Zod valida). Não interpretar como probabilidade de vitória.

### D-06: Estrutura do relatório (5 seções, A4 retrato)
**Decisão:** Seguir a estrutura do requisito:
- Seção 1: Indicadores principais de 2026 (cards)
- Seção 2: Análise do pipeline (gráficos 1-3)
- Seção 3: Análise do portfólio (gráficos 4-8)
- Seção 4: Análise técnica e homologações + acompanhamento (gráficos 9-12, tabela de atenção)
- Seção 5: Comparativo 2025 x 2026 (tabela comparativa + gráficos 13-16)
**Reversibilidade:** costly — define a estrutura visual do documento.
**Justificativa:** Especificação detalhada no objetivo do Phase 19.

### D-07: Formato A4 e impressão
**Decisão:** Layout A4 retrato (210mm x 297mm) com `@page { size: A4 portrait; margin: 12mm; }`. Impressão via navegador (Ctrl+P → Salvar como PDF). Não depender de screenshots.
**Reversibilidade:** reversible — ajuste de CSS.
**Justificaba:** Requisito explícito do Phase 19 (seção 10).

### D-08: Biblioteca de gráficos
**Decisão:** Usar `recharts` (já em dependências do package.json) para todos os gráficos. Não instalar nova biblioteca de gráficos.
**Reversibilidade:** reversible — mas adicionaria dependência.
**Justificativa:** `recharts` ^3.8.0 já está em `apps/web/package.json`. `chart.js` também está disponível.

### D-09: Filtros funcionais
**Decisão:** Filtros por produto, ecossistema, utility, país (country), KAM (kam) e equipe técnica (technicalSalesGroup). Os filtros refletem em indicadores, gráficos e tabelas. Ao imprimir, filtros ativos devem ser exibidos no documento.
**Reversibilidade:** reversible — pode ser implementado em fases.
**Justificativa:** Requisito do Phase 19 (seção 12).

### D-10: Autenticação e autorização
**Decisão:** Usar autenticação Firebase existente (AuthContext). Qualquer usuário autenticado pode visualizar o relatório. Não há restrição por role para visualização. Dados são filtrados por `ownerId` apenas se o usuário não for admin (seguir padrão existente de `isAdmin`/`userGroup` em useOpportunities.ts).
**Reversibilidade:** costly — altera modelo de segurança.
**Justificativa:** Arquitetura existente de auth. Não criar nova camada de autorização.

### D-11: Carregamento de dados
**Decisão:** Carregar oportunidades via `onSnapshot` em `collection(db, 'opportunities')` (padrão existente de useOpportunities.ts e useAMIReport.ts). Não carregar toda a coleção indiscriminadamente — aplicar filtros no cliente após o carregamento, pois o volume de oportunidades é gerenciável.
**Reversibilidade:** reversible — pode mover para agregação backend se o volume crescer.
**Justificativa:** Padrão existente no codebase. Não há serviço de agregação backend para oportunidades.

### D-12: Tratamento de edge cases
**Decisão:** Tratamento para: loading (skeleton), falha na consulta, ausência de oportunidades, campos nulos/vazios, divisão por zero (taxas mostram N/A quando denominador zero), períodos sem dados, valores fora da escala (progress > 100 ou < 0), oportunidades sem lastCustomerDiscussion.
**Reversibilidade:** reversible — ajuste de lógica.
**Justificativa:** Requisito do Phase 19 (seção 12 e 13).
</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` — Phase 19 goal and definition (lines ~164-190)
- `.planning/PROJECT.md` — Project constraints (persistence, auth, design tokens)
- `.planning/REQUIREMENTS.md` — v1 requirements SEC-01 to SEC-09, CONN, EXPL, SYNC, STAT, TEST
- `.planning/STATE.md` — Current phase state (Phase 14 executing, Phase 19 added)
- `shared/types/crm/index.ts` — Opportunity interface (full field definitions)
- `shared/schemas/index.ts` — opportunitySchema (Zod validation, defaults)
- `apps/web/src/hooks/useOpportunities.ts` — Existing opportunities CRUD hook (collection name, defaults, filters)
- `apps/web/src/hooks/useAMIReport.ts` — Existing report hook (isWin/isLoss/isOpen, data aggregation, PDF export pattern)
- `apps/web/src/pages/AMIWinLossReport.tsx` — Existing report page (to be refactored)
- `apps/web/src/components/Report/ReportPDF.tsx` — Existing PDF page renderer (to be refactored)
- `apps/web/src/components/Report/ReportOverview.tsx` — Existing overview charts (to be refactored)
- `apps/web/src/components/Report/ReportControls.tsx` — Existing report controls (to be refactored)
- `apps/web/src/pages/Reports.tsx` — Existing reports listing page
- `apps/web/src/components/Header.tsx` — Search catalog navigation item (line 26)
- `apps/web/src/components/navigation/AppSidebar.tsx` — Sidebar navigation item (line 45)
- `apps/web/src/routes/index.tsx` — Route definition (line 19, 68)
- `apps/web/src/components/ui/` — shadcn/ui components (card, table, badge, select, etc.)
- `apps/web/src/lib/utils.ts` — cn() helper and Tailwind config
- `apps/web/src/styles/designSystem.ts` — Design tokens (CSS variables)
- `apps/web/package.json` — Dependencies (recharts ^3.8.0, chart.js ^4.5.1, jspdf, html2canvas, pdfjs-dist, xlsx)
</canonical_refs>

<codebase_context>
## Reusable Assets and Patterns

**UI Components (shadcn/ui):**
- Card, CardHeader, CardContent, CardTitle, CardDescription (`components/ui/card`)
- Table, TableBody, TableCell, TableHead, TableHeader, TableRow (`components/ui/table`)
- Badge (`components/ui/badge`)
- Button (`components/ui/button`)
- Select, SelectContent, SelectItem, SelectTrigger, SelectValue (`components/ui/select`)
- Progress (`components/ui/progress` — verificar existência)
- Skeleton (`components/ui/skeleton` — verificar existência)
- Dialog (`components/ui/dialog` — verificar existência)
- Tooltip (`components/ui/tooltip` — verificar existência)
- Popover (`components/ui/popover` — verificar existência)

**Charts:** `recharts` (BarChart, LineChart, PieChart, Bar, Line, Pie, Cell, XAxis, YAxis, CartesianGrid, ChartTooltip, ChartContainer) — usado em ReportOverview.tsx

**PDF Export:** `jsPDF` + `html2canvas` — padrão existente em useAMIReport.ts:401-458

**Data Access:** `onSnapshot` + `collection(db, 'opportunities')` — padrão de useOpportunities.ts:34-50

**Win/Loss/Open Classification:** isWin/isLoss/isOpen substring logic — useAMIReport.ts:102-114

**Authentication:** `useAuth()` from `contexts/AuthContext` — isAdmin, userGroup, currentUser

**Styling:** Tailwind CSS v4, CSS variables from `globals.css`, `cn()` helper from `lib/utils.ts`

**Route Pattern:** Lazy import + PrivateRoute + Layout — routes/index.tsx

**Navigation:** searchCatalog in Header.tsx and AppSidebar.tsx — item label/path/description/keywords/category
</codebase_context>

<deferred_ideas>
## Noted for Later (Future Phases)

- SCP como métrica financeira — requer confirmação de significado, unidade e moeda (decisão D-03 exclui por now)
- Agregação backend para grandes volumes de oportunidades — se o volume crescer além do carregamento cliente viável
- Filtro por equipe técnica além de technicalSalesGroup — se houver modelo de equipe separado
- Histórico mensal de criação/fechamento — requer createdAt/closedAt confiáveis (não confirmados no modelo)
- Comparativo por mês (janeiro-dezembro) — requer datas de criação/fechamento, não apenas yearStart/yearEnd
- Mapa geográfico interativo — requer nova dependência (não introduzir somente para esta visualização)
- Snapshot/mês para comparação temporal — usa coleção `monthly_reports` existente (useAMIReport.ts)
- Exportação via Cloud Function (apis/reporting-functions) — atualmente é stub, não usar
</deferred_ideas>

<scope_creep_guardrail>
## Scope Guardrail

A fase entrega o relatório anual de oportunidades (2026 + comparação 2025). Não entregar:
- Nova rota (usar /AMIWinLossReport existente)
- Nova coleção Firestore ou backend
- Autenticação/autorização adicional além da existente
- SCP como métrica (excluído por decisão D-03)
- Funcionalidades de CRM, oportunidade CRUD, ou gestão de oportunidades
- Qualquer coisa fora do escopo de relatório analítico de leitura
</scope_creep_guardrail>

<agent_discretion>
## the agent's Discretion

Nenhuma área ficou sem decisão. Todas as áreas cinza identificadas foram resolvidas nas decisões D-01 a D-12. Em modo auto, seguir as decisões capturadas neste documento.
</agent_discretion>