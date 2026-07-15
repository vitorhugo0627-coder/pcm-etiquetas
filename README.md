# PCM Moreno - Etiquetas Técnicas

Abra `index.html` diretamente no Chrome, Edge ou Firefox. O aplicativo não usa servidor, banco de dados, Python ou Node.js.

## Recursos

- Pré-visualização em tempo real e cadastro individual por tipo de equipamento.
- Fotos padrão locais em `assets/`, substituíveis sem editar o código.
- Importação de CSV e XLSX, com assistente de mapeamento salvo no navegador.
- Exportação da etiqueta visível em PNG ou JPG; PDF/impressão pelo diálogo do navegador.
- Geração em lote em arquivo ZIP com um PNG por equipamento.

## Formato recomendado para planilhas

Inclua uma coluna de tipo, TAG e os campos que quiser preencher. O assistente permite associar qualquer cabeçalho aos campos da etiqueta. Para arquivos `.xls` antigos, use **Salvar como > Pasta de trabalho do Excel (.xlsx)** antes de importar.

## Extensão futura

Para acrescentar um tipo, adicione um objeto em `equipmentTypes` no `script.js`, crie a lista de campos e coloque uma imagem correspondente em `assets/`.
