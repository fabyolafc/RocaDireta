-- Recebimento confirmado pelo comprador: quando o pedido ficou pronto (prazo
-- para o produtor concluir sem resposta) e o aviso "não recebi".
ALTER TABLE "Order" ADD COLUMN "readyAt" TIMESTAMP(3),
ADD COLUMN "notReceivedAt" TIMESTAMP(3);

ALTER TABLE "OrderEvent" ADD COLUMN "notReceived" BOOLEAN NOT NULL DEFAULT false;

-- Pedidos que já estavam prontos: o prazo começa agora, para o comprador ter
-- os 7 dias inteiros para responder depois que a regra passa a valer.
UPDATE "Order" SET "readyAt" = CURRENT_TIMESTAMP WHERE "status" = 'READY';
