import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { useUser } from "@/context/UserContext";
import FinancialWorkspace from "./pages/Financial/FinancialWorkspace";
import { QaPage, QaAdmin } from "./pages/QaPage";
import PartDetailPage from "./pages/PartDetailPage";
import PartsPage from "./pages/PartsPage";
import HomePage from "./pages/HomePage";
import SignInPage from "./pages/SignInPage";
import DashboardPage from "./pages/Dashboard/DashboardPage";
import EditWorkOrderPage from "./pages/EditWorkOrder/EditWorkOrderPage";
import FilteredAssetPage from "./pages/ListAsset/FilteredAssetPage";
import EditAssetPage from "./pages/EditAsset/EditAssetPage";
import PrivateRoute from "./components/PrivateRoute";
import NotFound from "./pages/NotFound";
import FilteredWorkOrderPage from "./pages/ListWorkOrders/FilteredWorkOrderPage";
import TemplateListPage from "./pages/ListTemplates/TemplateListPage";
import TemplateEditPage from "./pages/EditTemplates/TemplateEditPage";
import TemplateCreatePage from "./pages/AddTemplate/TemplateCreatePage";
import SidebarLayout from "./components/SidebarLayout";

import ContractsLayout from "@/pages/Contracts/ContractsLayout";
import Dashboard from "@/pages/Contracts/Dashboard";
import Assets from "@/pages/Contracts/Assets";
import RenewalDashboard from "@/pages/Contracts/RenewalDashboard";
import ContractsPage from "@/pages/Contracts/Contracts/ContractsPage";
import ContractDetailsPage from "@/pages/Contracts/Contracts/ContractDetailPage";
import ContactRoute from "@/pages/Contacts/ContactRoute";
import FollowUpRoute from "@/pages/FollowUps/FollowUpRoute";
import InteractionRoute from "@/pages/Interactions/InteractionRoute";
import ReportsRoute from './pages/Reports/ReportsRoute';
import AssetHistoryReportPage from './pages/Reports/AssetHistoryReportPage';
import WorkOrderReportPage from './pages/Reports/WorkOrderReportPage';
import MonthEndReportPage from './pages/Reports/MonthEndReportPage';
import YearEndReportPage from './pages/Reports/YearEndReportPage';

function RootRedirect() {
  const { user } = useUser();
  const token = localStorage.getItem("token");
  const isAuthed = !!(user as any)?._id || !!token;
  return <Navigate to={isAuthed ? "/dashboard" : "/signin"} replace />;
}

export default function App() {
  const { user } = useUser();
  if (user?.role === 'qa' && localStorage.getItem('token')) {
    return <Router><Routes>
      <Route path="/qa" element={<QaPage />} />
      <Route path="*" element={<Navigate to="/qa" replace />} />
    </Routes></Router>;
  }
  return (
    <>
      <ToastContainer />
      <Router>
        <Routes>
          <Route path="/admin" element={<PrivateRoute><QaAdmin /></PrivateRoute>} />
          <Route path="/qa" element={<PrivateRoute><QaPage /></PrivateRoute>} />
          {/* Public routes */}
          <Route path="/" element={<RootRedirect />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/signin" element={<SignInPage />} />

          {/* Authenticated routes wrapped in SidebarLayout */}
          <Route path="/parts/:partId" element={<SidebarLayout><PrivateRoute><PartDetailPage /></PrivateRoute></SidebarLayout>} />
          <Route path="/parts" element={<SidebarLayout><PrivateRoute><PartsPage /></PrivateRoute></SidebarLayout>} />
          <Route path="/reports" element={<SidebarLayout><PrivateRoute><ReportsRoute /></PrivateRoute></SidebarLayout>} />
          <Route path="/reports/asset-history" element={<SidebarLayout><PrivateRoute><ReportsRoute content={<AssetHistoryReportPage />} /></PrivateRoute></SidebarLayout>} />
          <Route path="/reports/work-orders" element={<SidebarLayout><PrivateRoute><ReportsRoute content={<WorkOrderReportPage />} /></PrivateRoute></SidebarLayout>} />
          <Route path="/reports/open-pm" element={<SidebarLayout><PrivateRoute><ReportsRoute content={<WorkOrderReportPage initialMode="pm" />} /></PrivateRoute></SidebarLayout>} />
          <Route path="/reports/month-end" element={<SidebarLayout><PrivateRoute><ReportsRoute content={<MonthEndReportPage />} /></PrivateRoute></SidebarLayout>} />
          <Route path="/reports/year-end" element={<SidebarLayout><PrivateRoute><ReportsRoute content={<YearEndReportPage />} /></PrivateRoute></SidebarLayout>} />
          <Route
            path="/dashboard"
            element={
              <SidebarLayout>
                <PrivateRoute>
                  <DashboardPage />
                </PrivateRoute>
              </SidebarLayout>
            }
          />
          <Route
            path="/assets"
            element={
              <SidebarLayout>
                <FilteredAssetPage />
              </SidebarLayout>
            }
          />
          <Route
            path="/assets/edit/:id"
            element={
              <SidebarLayout>
                <EditAssetPage />
              </SidebarLayout>
            }
          />
          <Route
            path="/workorders"
            element={
              <SidebarLayout>
                <FilteredWorkOrderPage />
              </SidebarLayout>
            }
          />
          <Route
            path="/workorders/edit/:id"
            element={
              <SidebarLayout>
                <EditWorkOrderPage />
              </SidebarLayout>
            }
          />
          <Route
            path="/templates"
            element={
              <SidebarLayout>
                <TemplateListPage />
              </SidebarLayout>
            }
          />
          <Route
            path="/templates/edit/:id"
            element={
              <SidebarLayout>
                <TemplateEditPage />
              </SidebarLayout>
            }
          />
          <Route
            path="/templates/new"
            element={
              <SidebarLayout>
                <TemplateCreatePage />
              </SidebarLayout>
            }
          />
          {/* 👇 Contracts area */}
          <Route
            path="/followups"
            element={
              <SidebarLayout>
                <PrivateRoute>
                  <FollowUpRoute />
                </PrivateRoute>
              </SidebarLayout>
            }
          />
          <Route
            path="/contacts"
            element={
              <SidebarLayout>
                <PrivateRoute>
                  <ContactRoute />
                </PrivateRoute>
              </SidebarLayout>
            }
          />
          <Route
            path="/contracts"
            element={
              <SidebarLayout>
                <ContractsLayout />
              </SidebarLayout>
            }
          >
            <Route index element={<ContractsPage />} />
            <Route path="renewals" element={<RenewalDashboard />} />
            <Route path=":id" element={<ContractDetailsPage />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="assets" element={<Assets />} />
          </Route>
            {import.meta.env.VITE_FINANCIAL_WORKSPACE === 'true' &&
              <Route path="/financial" element={<SidebarLayout><PrivateRoute><FinancialWorkspace /></PrivateRoute></SidebarLayout>} />}

          <Route
            path="/interactions"
            element={
              <SidebarLayout>
                <PrivateRoute>
                  <InteractionRoute />
                </PrivateRoute>
              </SidebarLayout>
            }
          />

          {/* Legacy customer routes */}
          <Route path="/customer/dashboard" element={<Navigate to="/dashboard" replace />} />
          <Route path="/customer" element={<Navigate to="/dashboard" replace />} />

          {/* Catch-all */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </>
  );
}
