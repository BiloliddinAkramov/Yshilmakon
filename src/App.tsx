import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { CodeLoginModal } from './components/CodeLoginModal.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ScrollProgressBar } from './components/MotionPrimitives.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { SchoolCabinetPage } from './pages/SchoolCabinetPage.tsx';
import { SchoolDetailPage } from './pages/SchoolDetailPage.tsx';

export default function App() {
  const [codeModalOpen, setCodeModalOpen] = useState(false);

  return (
    <ThemeProvider>
      <ErrorBoundary>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <ScrollProgressBar />
            <Routes>
              <Route
                path="/"
                element={<LandingPage onOpenCodeModal={() => setCodeModalOpen(true)} />}
              />
              <Route
                path="/maktab/:id"
                element={<SchoolDetailPage onOpenCodeModal={() => setCodeModalOpen(true)} />}
              />
              <Route
                path="/kabinet"
                element={<SchoolCabinetPage onOpenCodeModal={() => setCodeModalOpen(true)} />}
              />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>

            <CodeLoginModal isOpen={codeModalOpen} onClose={() => setCodeModalOpen(false)} />
          </BrowserRouter>
        </MotionConfig>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
