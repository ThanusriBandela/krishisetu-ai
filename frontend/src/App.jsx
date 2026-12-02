import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import RequireRole from "./components/RequireRole.jsx";
import Auth from "./pages/Auth.jsx";
import FarmerDashboard from "./pages/FarmerDashboard.jsx";
import RequestMachinery from "./pages/RequestMachinery.jsx";
import AIRecommendation from "./pages/AIRecommendation.jsx";
import AllocationStatus from "./pages/AllocationStatus.jsx";
import MachineDemo from "./pages/MachineDemo.jsx";
import Support from "./pages/Support.jsx";
import GovtDashboard from "./pages/GovtDashboard.jsx";
import RequestManagement from "./pages/RequestManagement.jsx";
import FleetTracking from "./pages/FleetTracking.jsx";
import UploadVideos from "./pages/UploadVideos.jsx";

const farmer = (el) => <RequireRole role="farmer">{el}</RequireRole>;
const officer = (el) => <RequireRole role="officer">{el}</RequireRole>;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Auth />} />

      <Route path="/farmer" element={farmer(<FarmerDashboard />)} />
      <Route path="/farmer/request" element={farmer(<RequestMachinery />)} />
      <Route path="/farmer/recommendation" element={farmer(<AIRecommendation />)} />
      <Route path="/farmer/allocations" element={farmer(<AllocationStatus />)} />
      <Route path="/farmer/demo" element={farmer(<MachineDemo />)} />
      <Route path="/farmer/support" element={farmer(<Support />)} />

      <Route path="/govt" element={officer(<GovtDashboard />)} />
      <Route path="/govt/fleet" element={officer(<FleetTracking />)} />
      <Route path="/govt/requests" element={officer(<RequestManagement />)} />
      <Route path="/govt/videos" element={officer(<UploadVideos />)} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
