import './styles.css'
import { App } from './App'

// Renderer bootstrap: find the mount point and start the screen router.
const root = document.getElementById('app')
if (!root) {
  throw new Error('Root element #app was not found in index.html')
}

const app = new App(root)
app.start()
