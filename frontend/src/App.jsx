import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AboutPage from './shared/pages/AboutPage';
import AuthPage from './shared/pages/AuthPage';
import RegisterPage from './shared/pages/RegisterPage';
import SakhiLayout from './sakhi/SakhiLayout';
import { SakhiHome, SakhiCurrentOrder, SakhiOrderHistory, SakhiAIAssistant } from './sakhi/SakhiTabs';
import { SakhiAccount, SakhiSharedWork, SakhiTotalEarnings } from './sakhi/SakhiMenuPages';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AboutPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/register/:role" element={<RegisterPage />} />
        <Route path="/sakhi" element={<SakhiLayout />}>
          <Route index element={<SakhiHome />} />
          <Route path="current-order" element={<SakhiCurrentOrder />} />
          <Route path="history" element={<SakhiOrderHistory />} />
          <Route path="assistant" element={<SakhiAIAssistant />} />
          <Route path="account" element={<SakhiAccount />} />
          <Route path="shared-work" element={<SakhiSharedWork />} />
          <Route path="earnings" element={<SakhiTotalEarnings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
