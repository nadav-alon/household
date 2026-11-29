import { render } from 'preact'
import '../src/ui/tokens.css'
import '../src/ui/base.css'
import './gallery.css'
import { Gallery } from './Gallery.tsx'
import { schemesCss } from './schemes.ts'

const style = document.createElement('style')
style.textContent = schemesCss()
document.head.append(style)

render(<Gallery />, document.getElementById('app')!)
