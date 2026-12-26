import { useNetworkState } from 'expo-network';

/** True unless the device reports no connection or no internet reachability. */
export function useOnline(): boolean {
  const state = useNetworkState();
  return state.isConnected !== false && state.isInternetReachable !== false;
}
