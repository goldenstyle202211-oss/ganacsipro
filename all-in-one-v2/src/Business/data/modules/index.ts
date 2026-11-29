import { NavigateFunction } from 'react-router-dom';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { ModuleConfig } from '@/src/Business/components/portal/ModulePage';
import { buildSalesCatalogModule } from './salesCatalogModules';
import { buildTradeFinanceModule } from './tradeFinanceModules';
import { buildPeopleOpsInsightModule } from './peopleOpsInsightModules';

export function resolveModuleConfig(
  subpath: string,
  biz: ReturnType<typeof useBusiness>,
  navigate: NavigateFunction
): ModuleConfig | null {
  return (
    buildSalesCatalogModule(subpath, biz, navigate) ||
    buildTradeFinanceModule(subpath, biz, navigate) ||
    buildPeopleOpsInsightModule(subpath, biz, navigate)
  );
}
