import { useTheme } from './components/ui/useTheme'
import { AppRouter } from './routes/AppRouter'

export default function App(): React.JSX.Element {
  return <AppRouter theme={useTheme()} />
}
