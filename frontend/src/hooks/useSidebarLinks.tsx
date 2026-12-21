import {
  FaTachometerAlt,
  FaBoxes,
  FaClipboardList,
  FaTools,
  FaUserShield,
  FaUbuntu,
  FaAtlas,
  FaAddressBook,
  FaBell,
  FaComments,
} from "react-icons/fa";
import { ReactElement } from "react";

interface SidebarLink {
  to: string;
  label: string;
  icon: ReactElement;
}

export const useSidebarLinks = (
  role: "admin" | "technician" | "customer" | "viewer",
  canAccessContacts = false,
  canAccessFollowUps = false,
  canAccessInteractions = false
): SidebarLink[] => {

  if (role === "customer") {
    return [
      { to: "/contracts/dashboard", label: "Dashboard", icon: <FaTachometerAlt /> },
      { to: "/contracts/assets", label: "Assets", icon: <FaBoxes /> },
      { to: "/contracts", label: "Contracts", icon: <FaAtlas /> },
    ];
  }
  
  const commonLinks: SidebarLink[] = [
    { to: "/dashboard", label: "Home", icon: <FaTachometerAlt /> },
    { to: "/assets", label: "Assets", icon: <FaBoxes /> },
    { to: "/workorders", label: "Work Orders", icon: <FaClipboardList /> },
    { to: "/parts", label: "Parts", icon: <FaTools /> },
    { to: "/templates", label: "Templates", icon: <FaUbuntu /> },
    { to: "/contracts", label: "Contracts", icon: <FaAtlas /> },
  ];

  if (role === 'admin') {
    commonLinks.push({to:'/contracts/renewals', label:'Renewal dashboard', icon:<FaBell />});
  }

  if (canAccessFollowUps) {
    commonLinks.push({ to: "/followups", label: "Follow Ups", icon: <FaBell /> });
  }

  if (canAccessContacts) {
    commonLinks.push({ to: "/contacts", label: "Contacts", icon: <FaAddressBook /> });
  }

  if (canAccessInteractions) {
    commonLinks.push({
      to: "/interactions",
      label: "Interactions",
      icon: <FaComments />,
    });
  }

  const adminLinks: SidebarLink[] = [
    { to: "/admin", label: "Admin", icon: <FaUserShield /> },
  ];

  if (role === 'admin' || role === 'technician') {
    commonLinks.push({ to: '/reports', label: 'Reports', icon: <FaClipboardList /> });
  }

  if (role === "admin") return [...commonLinks, ...adminLinks];
  return commonLinks;
};
