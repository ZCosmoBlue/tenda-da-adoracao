# Quadro de Avisos

Na página /administrador abra Quadro de Avisos. O proprietário gerencia os registros em /administrador/avisos. Editoras acessam somente a leitura. Na página inicial, o atalho é /#avisos. O aviso simples nas configurações continua independente.

## Publicação

1. Clique em Novo aviso. Preencha título e conteúdo. Escolha categoria, prioridade, público e se deseja fixar. Todos inclui visitantes. Equipe inclui administrador e editoras. O proprietário consegue consultar todo o conteúdo administrativo, inclusive avisos destinados às editoras.
2. Use horários de Porto Velho. Escolha Rascunho para guardar ou Publicar na data indicada. Datas futuras entram como programadas. A expiração é opcional e exclusiva. Revise as datas de rascunhos antigos antes de publicar.
3. Adicione, se desejar, um link HTTPS e um JPG, PNG ou PDF. Imagens até 16 MiB podem ser compactadas automaticamente. O arquivo final deve ter até 1,5 MiB. Confira em Prévia. PDFs são baixados, não incorporados. A validação de assinatura e tamanho não substitui antivírus.
4. Consulte Histórico para ver versões e responsáveis. Excluir apaga a publicação e suas leituras com confirmação. O histórico mantém os textos, identificadores e metadados, sem os arquivos binários. Uma edição incrementa a revisão e faz o aviso aparecer novamente como não lido.
5. O quadro consulta o servidor ao abrir, ao recuperar o foco e a cada minuto. Leitura sem login é local ao navegador e ao domínio. Contas autorizadas têm leituras sincronizadas no banco.

## Operação

A migração church_notice_board em supabase/notices.sql já foi aplicada no projeto da igreja. Não reaplicar. Cria church_notices, church_notice_reads e church_notice_history com RLS e gatilho de auditoria. Não há chave administrativa no aplicativo. Os anexos são armazenados em Base64 na tabela e servidos numa rota com os mesmos controles de acesso. Acompanhe o consumo do Postgres. Os backups específicos da galeria não incluem essas tabelas. Inclua as três em um backup PostgreSQL antes de qualquer manutenção.

A tabela usa paginação local de seis itens após consultas de 500 em 500, sem conteúdo binário. O histórico traz dez versões por página do servidor. O quadro é voltado a um acervo de porte comunitário.

## Validação

Use node scripts/test-notices.mjs, os demais scripts test-*.mjs, npx tsc --noEmit, npm run lint e npm run build. O arquivo supabase/test-notices.sql é um teste transacional para ambiente de teste com proprietário e editora ativos. Execute inteiro, incluindo ROLLBACK. Não cria contas nem deixa avisos de exemplo.
