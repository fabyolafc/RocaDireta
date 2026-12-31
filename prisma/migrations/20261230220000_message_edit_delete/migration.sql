-- Editar e apagar mensagem dos chats. Só adiciona colunas opcionais; não altera dados.
ALTER TABLE "Message" ADD COLUMN "editedAt" TIMESTAMP(3),
ADD COLUMN "deletedAt" TIMESTAMP(3);
