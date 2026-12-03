import {PartsTransitSection} from '../parts/PartsTransitSection';
import {useAuthStore} from '../../stores/authStore';
import {TreasuryWorkspace} from './TreasuryWorkspace';

export function TreasuryPartsTransitPage(){
  const agencyId=useAuthStore(state=>state.currentAgency?.id);
  return <TreasuryWorkspace><PartsTransitSection key={agencyId}/></TreasuryWorkspace>;
}
