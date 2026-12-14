import { useAuth } from '../features/auth/authContext';
import { MyLabWorkspace } from '../features/my-lab/MyLabWorkspace';

export function MyLabPage() {
  const { user } = useAuth();
  return <MyLabWorkspace key={user?.id ?? 'guest'} />;
}
