import React, { useState } from 'react';
import { Layout, type PageId } from './components/Layout';
import { StoreProvider } from './context/StoreContext';
import { DashboardPage } from './pages/DashboardPage';
import { FinancialPage } from './pages/FinancialPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { OptimizerPage } from './pages/OptimizerPage';
import { ProductionPage } from './pages/ProductionPage';
import { RecipesPage } from './pages/RecipesPage';

const AppContent: React.FC = () => {
  const [activePage, setActivePage] = useState<PageId>('dashboard');

  return (
    <Layout activePage={activePage} onSelectPage={setActivePage}>
      {activePage === 'dashboard' && <DashboardPage onNavigate={setActivePage} />}
      {activePage === 'materials' && <MaterialsPage />}
      {activePage === 'recipes' && <RecipesPage />}
      {activePage === 'production' && <ProductionPage />}
      {activePage === 'financial' && <FinancialPage />}
      {activePage === 'optimizer' && <OptimizerPage />}
    </Layout>
  );
};

export function App() {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}

export default App;
