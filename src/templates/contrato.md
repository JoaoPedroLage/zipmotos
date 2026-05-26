# Template do Contrato — ZipMotos (campos com marcadores {{…}})

Este é o template fixo para geração automática do PDF. O sistema substitui cada
marcador `{{...}}` pelos dados do banco. Campos sem dado no banco (CPF, RG do
locatário etc.) já vêm da tabela `locatarios`. As fotos da vistoria de entrega
entram como Anexo I.

Mapa de origem dos dados:

- {{locatario.*}}  → tabela locatarios
- {{moto.*}}       → tabela motos
- {{contrato.*}}   → tabela contratos
- {{vistoria.*}}   → vistoria de tipo ‘entrega’ do contrato
- {{locador.*}}    → dados fixos da ZipMotos (preencher uma vez na config)

==================================================================

CONTRATO DE LOCAÇÃO DE MOTOCICLETA
ZIPMOTOS

QUALIFICAÇÃO DAS PARTES

LOCADOR: ZIPMOTOS, inscrita no CNPJ sob o nº {{locador.cnpj}}, com sede em
{{locador.endereco}}, neste ato representada por seu responsável legal.

LOCATÁRIO: {{locatario.nome}}
CPF: {{locatario.cpf}}   RG: {{locatario.rg}}
CNH nº: {{locatario.cnh_numero}}  Categoria: {{locatario.cnh_categoria}}  Validade: {{locatario.cnh_validade}}
Endereço: {{locatario.endereco}}
Telefone: {{locatario.telefone}}   E-mail: {{locatario.email}}

CLÁUSULA 1 – OBJETO E PRAZO
1.1. O presente contrato tem como objeto a locação da motocicleta descrita abaixo:
Marca/Modelo: {{moto.marca_modelo}}   Placa: {{moto.placa}}   Ano: {{moto.ano}}
Chassi: {{moto.chassi}}   RENAVAM: {{moto.renavam}}   Hodômetro na entrega: {{vistoria.km}} km
1.2. A locação vigorará com início em {{contrato.data_inicio}} e término em
{{contrato.data_fim}}, podendo ser renovada por acordo escrito entre as partes.
1.3. A motocicleta destina-se exclusivamente ao uso declarado pelo LOCATÁRIO no ato da contratação.

CLÁUSULA 2 – VALOR E FORMA DE PAGAMENTO
2.1. O valor da locação será de R$ {{contrato.valor_semanal}} por semana, com
vencimento semanal no mesmo dia da semana do início da locação.
2.2. O pagamento será realizado por meio acordado entre as partes, tendo o
comprovante como prova de quitação.
2.3. O atraso no pagamento acarretará multa de 2% sobre o valor devido, acrescida
de juros de mora de 1% ao mês, calculados pro rata die.

CLÁUSULA 3 – CAUÇÃO
3.1. O LOCATÁRIO depositará, a título de caução, o valor de R$ {{contrato.caucao}},
destinado a garantir o cumprimento das obrigações deste contrato.
3.2. A caução poderá ser utilizada para cobrir, comprovadamente: danos, multas e
infrações de responsabilidade do LOCATÁRIO, valores de locação em aberto e demais
prejuízos a que o LOCATÁRIO tenha dado causa.
3.3. Qualquer retenção da caução será justificada por escrito ao LOCATÁRIO, com a
respectiva comprovação.
3.4. O saldo da caução, deduzidos eventuais valores devidos, será devolvido ao
LOCATÁRIO após a devolução da motocicleta e a conclusão da vistoria de retorno.

CLÁUSULA 4 – RESPONSABILIDADES DO LOCATÁRIO
4.1. O LOCATÁRIO declara receber a motocicleta em condições de uso, conforme o
Laudo de Vistoria de Entrega (Anexo I), parte integrante deste contrato.
4.2. Durante a vigência do contrato, o LOCATÁRIO é responsável por: multas e
infrações de trânsito do período; danos por mau uso, negligência ou imperícia;
manutenções decorrentes de uso inadequado; abastecimento, limpeza e zelo do veículo.
4.3. Em caso de roubo, furto, sinistro com perda total ou não devolução da
motocicleta, o LOCATÁRIO obriga-se a: (i) comunicar o LOCADOR imediatamente;
(ii) registrar Boletim de Ocorrência em até 24 horas, entregando cópia ao LOCADOR;
e (iii) indenizar o LOCADOR pelo valor de mercado da motocicleta apurado pela
Tabela FIPE vigente na data do evento, deduzido o valor já retido a título de caução.
4.4. O LOCATÁRIO declara ciência de que a motocicleta NÃO possui cobertura de
seguro, razão pela qual assume integral responsabilidade pelos riscos de roubo,
furto e perda total, ressalvadas as hipóteses de caso fortuito ou força maior
alheias à sua conduta.
4.5. O valor da indenização da Cláusula 4.3 poderá ser pago de forma parcelada, em
até ______ parcelas, mediante instrumento próprio de confissão de dívida.

CLÁUSULA 5 – OBRIGAÇÕES DO LOCADOR
5.1. Entregar a motocicleta com documentação regular, licenciamento em dia e em
condições adequadas de uso e segurança.
5.2. Responsabilizar-se pelas manutenções de desgaste natural e defeitos
preexistentes não imputáveis ao LOCATÁRIO.

CLÁUSULA 6 – PROIBIÇÕES
É vedado ao LOCATÁRIO: emprestar, ceder ou sublocar a motocicleta; utilizá-la para
atividades ilícitas; conduzir sem habilitação válida; permitir a condução por
terceiro não autorizado por escrito; realizar modificações sem autorização do LOCADOR.

CLÁUSULA 7 – DEVOLUÇÃO
7.1. Ao término, a motocicleta será devolvida nas mesmas condições da entrega,
ressalvado o desgaste natural, mediante Laudo de Vistoria de Devolução.
7.2. A não devolução na data acordada, sem renovação formal, sujeita o LOCATÁRIO ao
pagamento proporcional dos dias excedentes e às medidas de recolhimento do veículo.

CLÁUSULA 8 – RESCISÃO
8.1. O descumprimento de qualquer cláusula faculta à parte prejudicada a rescisão.
8.2. Em caso de inadimplemento ou uso indevido, o LOCADOR poderá rescindir e
recolher a motocicleta mediante prévia notificação, salvo risco iminente ao patrimônio.

CLÁUSULA 9 – FORO
9.1. Fica eleito o foro da comarca de Belo Horizonte/MG, ressalvado o direito do
LOCATÁRIO consumidor de ajuizar ação no foro de seu domicílio, nos termos do CDC.

Belo Horizonte, {{contrato.data_inicio}}.

-----

LOCADOR – ZIPMOTOS                      LOCATÁRIO – {{locatario.nome}}

Testemunha 1: ____________________      Testemunha 2: ____________________
CPF: ____________________               CPF: ____________________

==================================================================
ANEXO I – LAUDO DE VISTORIA DE ENTREGA
Data: {{vistoria.data}}   KM: {{vistoria.km}}   Combustível: {{vistoria.nivel_combustivel}}
Checklist: pneus {{vistoria.pneus_ok}} | freios {{vistoria.freios_ok}} |
carenagem {{vistoria.carenagem_ok}} | retrovisores {{vistoria.retrovisores_ok}} |
farol {{vistoria.farol_ok}} | painel {{vistoria.painel_ok}} | banco {{vistoria.banco_ok}}
Observações: {{vistoria.observacoes}}
[Fotos da vistoria de entrega anexadas: frente, traseira, laterais, hodômetro]