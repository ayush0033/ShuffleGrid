import Console from '../../../components/Console';
import { notFound } from 'next/navigation';

export default async function AppRoute({ params }: { params: Promise<{ segments: string[] }> }) {
  const { segments } = await params;
  const route = segments.join('/');
  const knownRoutes = new Set([
    'overview', 'customers', 'health', 'settings', 'apps', 'environments', 'automation',
    'automation/shuffle/workflows', 'automation/shuffle/executions', 'automation/shuffle/notifications',
    'automation/calculator', 'automation/consumption', 'learning', 'team', 'roles', 'users',
  ]);
  const isDetailRoute = /^automation\/shuffle\/(workflows|executions)\/[^/]+$/.test(route);
  const isLegacyIntegrationRoute = route.startsWith('integrations/shuffle/');
  if (!knownRoutes.has(route) && !isDetailRoute && !isLegacyIntegrationRoute) notFound();
  return <Console route={route} />;
}
