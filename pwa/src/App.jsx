// [ENTRADA — componente raíz de la app.]
// Conecta el router (router/AppRouter.jsx) con React.
import { RouterProvider } from 'react-router-dom';
import router from './router/AppRouter.jsx';

export default function App() {
  return <RouterProvider router={router} />;
}
