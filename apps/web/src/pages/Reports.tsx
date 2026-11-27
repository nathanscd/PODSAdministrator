import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Clock3, FileBarChart } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTitle } from '../hooks/useTitle';
import { useLang } from '../contexts/LangContext';
import PageTransition from '../components/PageTransition';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';

const Reports = () => {
  const { t } = useLang();
  useTitle(`${t.sidebar.report} - PODS Administrator`);

  return (
    <PageTransition>
      <div className="report-force-light space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <Badge variant="outline" className="w-fit rounded-full px-3 py-1 text-[var(--muted-foreground)]">
              <BarChart3 className="size-3.5" />
              Analytics Hub
            </Badge>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
              {t.sidebar.report}
            </h1>
            <p className="max-w-2xl text-sm text-[var(--muted-foreground)]">
              Acompanhe desempenho comercial, pipeline e histórico executivo com uma visão clara para gestão.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <Link to="/AMIWinLossReport" className="block h-full">
              <Card className="group h-full border-[var(--border)] bg-[var(--card)] transition-all hover:border-[var(--primary)]/30 hover:shadow-[var(--shadow-card)]">
                <CardHeader className="space-y-4">
                  <div className="flex size-12 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] ring-1 ring-[var(--primary)]/15">
                    <FileBarChart className="size-6" />
                  </div>
                  <div className="space-y-1">
                    <CardTitle className="text-xl tracking-tight">AMI Win/Loss Report</CardTitle>
                    <CardDescription>
                      Visão executiva do pipeline, ganhos, perdas e distribuição por grupo, ecossistema e utilidade.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-between pt-0">
                  <span className="text-sm text-[var(--muted-foreground)]">Abrir dashboard</span>
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--primary)]">
                    Abrir <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <Card className="h-full border-[var(--border)] bg-[var(--card)]/80">
              <CardHeader className="space-y-4">
                <div className="flex size-12 items-center justify-center rounded-xl bg-[var(--muted)] text-[var(--muted-foreground)] ring-1 ring-[var(--border)]">
                  <Clock3 className="size-6" />
                </div>
                <div className="space-y-1">
                  <CardTitle className="text-xl tracking-tight">Histórico e snapshots</CardTitle>
                  <CardDescription>
                    Os snapshots mensais ficam dentro do AMI Report para comparação temporal e exportação.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <Link to="/AMIWinLossReport" className="inline-flex items-center gap-2 text-sm font-medium text-[var(--foreground)] hover:text-[var(--primary)]">
                  Ver snapshots <ArrowRight className="size-4" />
                </Link>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </PageTransition>
  );
};

export default Reports;