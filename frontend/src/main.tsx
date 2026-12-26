import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UserProvider } from "./context/UserContext";
import { FilteredDataProvider } from "./hooks/useFilteredStore"
import App from "./App";
import "./styles/index.css";
import { FacilityProvider } from "./context/FacilityContext";

import { SWRConfig } from 'swr';
import { useFinancialAccess } from './hooks/useFinancialAccess';

// Discard data from the previous account, grant or facility, including pending
// requests whose responses arrive after a scope switch.
function ScopedData() {
  const { actorId, facilityId, canRead, canEdit } = useFinancialAccess();
  const scope = JSON.stringify([actorId, facilityId, canRead, canEdit]);
  const client = React.useMemo(() => new QueryClient(), [scope]);
  return <SWRConfig key={scope} value={{ provider: () => new Map() }}>
    <QueryClientProvider client={client}>
      <FilteredDataProvider><App /></FilteredDataProvider>
    </QueryClientProvider>
  </SWRConfig>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <FacilityProvider>
      <UserProvider>
        <ScopedData />
      </UserProvider>
    </FacilityProvider>
  </React.StrictMode>
);
