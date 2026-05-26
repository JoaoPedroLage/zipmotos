Modelo simples do contrato de locação ZipMotos.
Placeholders {{chave}} são substituídos no PDF.
==========

CONTRATO DE ALUGUEL DE MOTO

LOCADORA: ZIPMOTOS — CNPJ {{locador.cnpj}} — {{locador.endereco}}

LOCATÁRIO(A): {{locatario.nome}}
CPF: {{locatario.cpf}} | RG: {{locatario.rg}}
CNH: {{locatario.cnh_numero}} (cat. {{locatario.cnh_categoria}}) — válida até {{locatario.cnh_validade}}
Endereço: {{locatario.endereco}}
Telefone: {{locatario.telefone}} | E-mail: {{locatario.email}}

MOTO: {{moto.marca_modelo}} — Placa {{moto.placa}} — Ano {{moto.ano}}
Chassi: {{moto.chassi}} | RENAVAM: {{moto.renavam}}

CONDIÇÕES

Para alugar a moto, o LOCATÁRIO paga o valor do aluguel e usa a moto.

Período: de {{contrato.data_inicio}} até {{contrato.data_fim}}.
Valor do aluguel: R$ {{contrato.valor_semanal}} por semana.
Caução: R$ {{contrato.caucao}} (devolvida ao final, descontados débitos ou avarias).

O LOCATÁRIO se responsabiliza pelo uso da moto, por multas e por danos durante o período do aluguel, e devolve a moto nas mesmas condições em que recebeu.


_________________________________
LOCADORA — ZIPMOTOS

_________________________________
LOCATÁRIO(A) — {{locatario.nome}} — CPF {{locatario.cpf}}


ANEXO — VISTORIA DE ENTREGA

Data: {{vistoria.data}} | KM: {{vistoria.km}} | Combustível: {{vistoria.nivel_combustivel}}

Pneus: {{vistoria.pneus_ok}} | Freios: {{vistoria.freios_ok}} | Carenagem: {{vistoria.carenagem_ok}}
Retrovisores: {{vistoria.retrovisores_ok}} | Farol: {{vistoria.farol_ok}} | Painel: {{vistoria.painel_ok}} | Banco: {{vistoria.banco_ok}}

Observações: {{vistoria.observacoes}}
