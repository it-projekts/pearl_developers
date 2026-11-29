import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './styles.css'
import './dream.css'
import './menu.css'
import './dreamy.css'
import './contact.css'
import './hero.css'
import './floating.css'
import './online.css'
import './who.css'
import './services.css'
import './values.css'
import './cta.css'
import './solutions.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)
