import { ExternalLink, Lock, Server } from "lucide-react";
import PageTransition from "../components/PageTransition";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { PageHero } from "../components/ui/page-hero";
import { useTitle } from "../hooks/useTitle";

export default function Orcas() {
  useTitle("Ambientes ORCAS - PODS Administrator");

  const orcaEnvironments = [
    {
      name: "Celesc QA",
      url: "http://137.131.187.143:8080/uap-ui/ui/page/index.html",
      type: "Quality Assurance",
      status: "Ambiente de testes",
    },
    {
      name: "Hybrid NIC",
      url: "http://168.138.226.103:8080/uap-ui/ui/page/index.html",
      type: "Produção",
      status: "Disponível",
    },
    {
      name: "Zeus TM",
      url: "http://150.230.65.107:8080/uap-ui/ui/page/index.html",
      type: "Produção",
      status: "Disponível",
    },
    {
      name: "ANDE Streetlight",
      url: "http://163.176.169.192:1443/uap-ui/ui/page/index.html",
      type: "Produção",
      status: "Disponível",
    },
    {
      name: "Pantheon NG",
      url: "http://129.148.40.172:8080/uap-ui/ui/page/index.html",
      type: "Next Generation",
      status: "Ambiente novo",
    },
  ];

  return (
    <PageTransition>
      <main className="min-h-screen bg-[var(--bg-app)] px-6 py-10 md:px-10">
        <div className="mx-auto w-full max-w-[1400px] space-y-7">
          <PageHero
            title="Ambientes ORCAS"
            description="Acesse os ambientes ORCA e consulte os dados de autenticação disponíveis para sua operação."
            icon={<Server className="h-6 w-6" />}
          />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className="space-y-4 xl:col-span-8">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-[var(--foreground)]">
                    Ambientes disponíveis
                  </h2>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {orcaEnvironments.length} conexões configuradas
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {orcaEnvironments.map((env) => (
                  <a
                    key={env.name}
                    href={env.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]"
                  >
                    <Card className="h-full min-h-[180px] cursor-pointer border-[var(--border-color)]/70 bg-[var(--card-bg)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-color)] hover:shadow-[var(--shadow-card)]">
                      <CardHeader className="flex flex-row items-start justify-between">
                        <div className="flex items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-3 text-[var(--accent-color)] transition-colors group-hover:bg-[var(--accent-color)] group-hover:text-[var(--bg-app)]">
                          <Server className="h-5 w-5" />
                        </div>
                        <Badge
                          variant="outline"
                          className="border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-secondary)]"
                        >
                          {env.type}
                        </Badge>
                      </CardHeader>

                      <CardContent className="mt-auto space-y-3">
                        <div>
                          <CardTitle className="text-xl text-[var(--text-primary)]">
                            {env.name}
                          </CardTitle>
                          <CardDescription className="mt-1 text-[var(--text-secondary)]">
                            {env.status}
                          </CardDescription>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          tabIndex={-1}
                          className="h-auto justify-start p-0 text-[var(--accent-color)] hover:bg-transparent"
                        >
                          Abrir ambiente
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </CardContent>
                    </Card>
                  </a>
                ))}
              </div>
            </section>

            <aside className="xl:col-span-4">
              <Card className="h-full border-[var(--border-color)]/70 bg-[var(--card-bg)] shadow-[var(--shadow-subtle)]">
                <CardHeader className="border-b border-[var(--border-color)]/60 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-2.5 text-[var(--accent-color)]">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-[var(--text-primary)]">
                        Credenciais ORCA
                      </CardTitle>
                      <CardDescription>
                        Usuários e senhas de acesso
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                        ORCA 10+
                      </p>
                      <Badge
                        variant="outline"
                        className="border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      >
                        Atual
                      </Badge>
                    </div>
                    <CredentialRow label="Usuário" value="ORCAAdmin" />
                    <CredentialRow label="Senha" value="ORCAAdmin2025--" />
                  </div>

                  <div className="h-px bg-[var(--border-color)]/60" />

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                        Legacy
                      </p>
                      <Badge
                        variant="outline"
                        className="border-[var(--border-color)] text-[var(--text-secondary)]"
                      >
                        Pré-10
                      </Badge>
                    </div>
                    <CredentialRow label="Usuário" value="MDCAdmin" />
                    <CredentialRow label="Senha" value="MDCAdmin2019-" />
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </main>
    </PageTransition>
  );
}

function CredentialRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--border-color)]/60 bg-[var(--bg-app)]/70 px-3.5 py-3">
      <span className="text-xs font-medium text-[var(--text-secondary)]">
        {label}
      </span>
      <code className="break-all text-right text-sm font-semibold text-[var(--text-primary)]">
        {value}
      </code>
    </div>
  );
}
