const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '../frontend/src/pages');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jsx'));

files.forEach(f => {
  const filePath = path.join(dir, f);
  let content = fs.readFileSync(filePath, 'utf8');
  
  if (content.includes('fetch(') && !content.includes("credentials: 'include'")) {
    // For fetch with options
    content = content.replace(/fetch\((.*?),\s*\{(.*?)\}\)/g, "fetch($1, { credentials: 'include', $2 })");
    // For fetch without options
    content = content.replace(/fetch\(([^,{}]+)\)(?!\s*=>)/g, (match, url) => {
      // If it's already got an options object, skip
      if (match.includes('{')) return match;
      return `fetch(${url}, { credentials: 'include' })`;
    });
    
    fs.writeFileSync(filePath, content);
    console.log('Updated ' + f);
  }
});
