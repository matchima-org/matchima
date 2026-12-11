// Shim so *.dc.html open directly in a browser: moves <helmet> content into <head>.
document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('helmet').forEach(function(h){while(h.firstChild)document.head.appendChild(h.firstChild);h.remove();});});
