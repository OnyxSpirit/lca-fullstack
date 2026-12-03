import { useParams } from 'react-router-dom';
import { DiagnosticsPanel } from './DiagnosticsPanel';

export function DiagnosticDetailPage() {
  const { id } = useParams();
  return <DiagnosticsPanel selectedId={id ?? ''} />;
}
