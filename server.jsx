// server.js

const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');

// ✅ 1. Import React and the server-side renderer
const React = require('react');
const ReactDOMServer = require('react-dom/server');

// ✅ 2. Import your actual React components
// Make sure the path is correct based on your folder structure.
const { NutritionTableComponent, IngredientsComponent } = require('./components/food-label-component');
// You would import your other components here as well...
// const { IngredientsComponent, SKUComponent } = require('./components/food-label-component');


const app = express();
const port = 4000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

/**
 * A map to easily look up your React components by their 'type' string.
 */
const componentMap = {
  'nutrition-table': NutritionTableComponent,
  'ingredients': IngredientsComponent,
  // 'ingredients': IngredientsComponent,
  // 'batch-no': SKUComponent,
  // ...etc
};

const generateLabelHTML = (components, dimensions) => {
  const componentDivs = components.map(comp => {
    // Look up the React component in our map
    const ComponentToRender = componentMap[comp.type];
    let innerHTML = '';

    if (ComponentToRender) {
      // ✅ 3. Use ReactDOMServer to convert the component to an HTML string!
      innerHTML = ReactDOMServer.renderToStaticMarkup(<ComponentToRender width={comp.width} height={comp.height} />);
    } else {
      // Fallback for simple components not in the map
      innerHTML = comp.content || comp.type;
    }

     return `
      <div class="component-wrapper" style="
        position: absolute; 
        left: ${comp.x}px; 
        top: ${comp.y}px; 
        width: ${comp.width}px; 
        height: ${comp.height}px;
      ">
        ${innerHTML}
      </div>
    `;
  }).join('');

    return `
    <html>
      <head>
        <meta charset="UTF-8">
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          html { -webkit-print-color-adjust: exact; }
          body, html { margin: 0; padding: 0; width: ${dimensions.width}mm; height: ${dimensions.height}mm; }
          * { box-sizing: border-box; }
          body { overflow: hidden; }

          /* ✅ 2. Add this new CSS rule */
          .component-wrapper > div {
            /* This targets the first div inside our wrapper (the one from your React component)
              and forces it to respect the container's height. The !important is
              necessary to override the inline style (height: 650px).
            */
            height: 100% !important;
          }
        </style>
      </head>
      <body>
        ${componentDivs}
      </body>
    </html>
  `;

};

// The API endpoint is the same as before
app.post('/generate-pdf', async (req, res) => {
  try {
    const { droppedComponents, dimensions } = req.body;
    const htmlContent = generateLabelHTML(droppedComponents, dimensions);

    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
    const page = await browser.newPage();
    
    // ✅ 5. We use 'networkidle0' to ensure Tailwind CSS has loaded from the CDN
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });
    
    const pdfBuffer = await page.pdf({
      width: `${dimensions.width}mm`,
      height: `${dimensions.height}mm`,
      printBackground: true,
    });

    await browser.close();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=food-label.pdf');
    res.send(pdfBuffer);
    console.log('PDF generated successfully with React component.');

  } catch (error) {
    console.error('Error generating PDF:', error);
    res.status(500).send('Error generating PDF');
  }
});

app.listen(port, () => {
  console.log(`PDF server listening at http://localhost:${port}`);
});