import type { VendorPublic } from '@shared/types';
import { useOutletContext } from 'react-router';

export interface AdminOutletContext {
  vendor: VendorPublic;
  setVendor: (next: VendorPublic) => void;
}

export function useAdminContext(): AdminOutletContext {
  return useOutletContext<AdminOutletContext>();
}
