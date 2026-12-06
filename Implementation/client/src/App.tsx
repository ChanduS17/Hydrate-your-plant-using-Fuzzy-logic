import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { Navbar } from './components/Navbar.js';
import { HomePage } from './pages/HomePage.js';
import { CreatePlantPage } from './pages/CreatePlantPage.js';
import { PlantDetailPage } from './pages/PlantDetailPage.js';
import { ProfilePage } from './pages/ProfilePage.js';
import { LoginPage } from './pages/LoginPage.js';
import { RegisterPage } from './pages/RegisterPage.js';

const MainApp: React.FC = () => {
  const { user, isLoading } = useAuth();

  // Route state
  const [currentView, setCurrentView] = useState<string>('home');
  const [selectedPlantId, setSelectedPlantId] = useState<string | undefined>(undefined);

  const handleNavigate = (view: string, plantId?: string) => {
    setCurrentView(view);
    if (plantId) setSelectedPlantId(plantId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-stone-950">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-3 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-stone-500 font-medium">Loading Hydrate your plant using fuzzy logic...</p>
        </div>
      </div>
    );
  }

  // If not logged in: show Login or Register
  if (!user) {
    return (
      <div className="min-h-screen bg-white dark:bg-stone-950 bg-mesh-nature">
        <Navbar currentView={currentView} onNavigate={handleNavigate} />
        <main className="pb-16">
          {currentView === 'register' ? (
            <RegisterPage
              onSwitchToLogin={() => handleNavigate('login')}
              onRegisterSuccess={() => handleNavigate('create')}
            />
          ) : (
            <LoginPage onSwitchToRegister={() => handleNavigate('register')} />
          )}
        </main>
      </div>
    );
  }

  const activeView = ['home', 'create', 'plant-detail', 'profile'].includes(currentView)
    ? currentView
    : 'home';

  return (
    <div className="min-h-screen bg-white dark:bg-stone-950 bg-mesh-nature flex flex-col justify-between">
      <div>
        <Navbar currentView={activeView} onNavigate={handleNavigate} />

        <main className="pb-16">
          {activeView === 'home' && (
            <HomePage onNavigate={handleNavigate} />
          )}

          {activeView === 'create' && (
            <CreatePlantPage
              onBack={() => handleNavigate('home')}
              onSuccess={(newId) => handleNavigate('plant-detail', newId)}
            />
          )}

          {activeView === 'plant-detail' && selectedPlantId && (
            <PlantDetailPage
              plantId={selectedPlantId}
              onBack={() => handleNavigate('home')}
            />
          )}

          {activeView === 'profile' && (
            <ProfilePage
              onBack={() => handleNavigate('home')}
              onNavigateToPlants={() => handleNavigate('create')}
            />
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="border-t border-stone-200 dark:border-stone-800 py-6 text-center text-xs text-stone-500 dark:text-stone-400">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-center gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-stone-700 dark:text-stone-300">
            <span>Hydrate your plant using fuzzy logic</span>
            <span>&bull;</span>
            <span className="text-emerald-800 dark:text-emerald-400 font-bold">Plant Care Scheduler</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: any }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('Unhandled app error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-stone-950 p-6 text-center">
          <div className="max-w-md w-full bg-white dark:bg-stone-900 border border-red-200 dark:border-red-900 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="w-12 h-12 bg-red-100 dark:bg-red-950 rounded-2xl flex items-center justify-center text-red-600 dark:text-red-400 mx-auto text-lg font-bold">
              !
            </div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Something went wrong
            </h2>
            <p className="text-xs text-stone-500">
              {this.state.error?.message || 'Unexpected application error.'}
            </p>
            <button
              onClick={() => {
                localStorage.removeItem('plant_care_token');
                window.location.reload();
              }}
              className="px-4 py-2 bg-emerald-800 text-white rounded-xl text-xs font-bold hover:bg-emerald-900 transition-colors cursor-pointer"
            >
              Reset Session & Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
