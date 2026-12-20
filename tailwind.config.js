// Configuración de los estilos: npm run css genera css/estilos.css a partir de las clases
// que aparecen en index.html y js/. Correlo cada vez que agregues o cambies clases.
module.exports = {
  content: ["./index.html", "./js/**/*.js"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"]
      }
    }
  }
};
