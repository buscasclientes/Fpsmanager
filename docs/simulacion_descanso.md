# Zona de descanso con cargas altas

`node tools/sim_lounge.js 6` (6 temporadas por fila, por carga y nivel de la sala; misma semilla para cada nivel). «Al jugar liga» = energía media de los 5 titulares justo antes del partido de liga (después del PCW y la liga interna del día). «Penaliz. liga» = lo que restan energía baja, forma baja y sobrecarga en ese partido.

```
carga                | nv | energía media | al jugar liga | % días <30 | forma | sobrecargas | días parados | penaliz. liga | +skill | % vict.
Intensa              |  0 |       64      |       68      |      4%    |   41  |     5.3      |     3.6       |    -3.7%      |   158  |    40
Intensa              |  1 |       70      |       71      |      0%    |   48  |     1.0      |     0.6       |    -1.2%      |   178  |    50
Intensa              |  2 |       87      |       86      |      0%    |   46  |     0.0      |     0.0       |    -1.2%      |   179  |    43
Intensa              |  3 |       99      |      100      |      0%    |   47  |     0.0      |     0.0       |    -1.1%      |   180  |    42
Intensa              |  4 |      100      |      100      |      0%    |   43  |     0.0      |     0.0       |    -1.4%      |   174  |    40

Intensa+PCW          |  0 |       63      |       60      |     14%    |   31  |     7.8      |     6.3       |    -7.7%      |   184  |    33
Intensa+PCW          |  1 |       69      |       63      |      6%    |   35  |     6.3      |     5.1       |    -6.0%      |   199  |    33
Intensa+PCW          |  2 |       76      |       67      |      0%    |   34  |     3.5      |     2.7       |    -4.6%      |   211  |    39
Intensa+PCW          |  3 |       83      |       76      |      0%    |   42  |     0.0      |     0.0       |    -2.4%      |   230  |    46
Intensa+PCW          |  4 |       97      |       92      |      0%    |   42  |     0.0      |     0.0       |    -2.2%      |   229  |    48

Intensa+PCW+interna  |  0 |       60      |       56      |     17%    |   31  |     9.7      |     6.7       |    -8.2%      |   187  |    25
Intensa+PCW+interna  |  1 |       69      |       62      |      6%    |   38  |     8.2      |     5.9       |    -5.9%      |   205  |    33
Intensa+PCW+interna  |  2 |       73      |       64      |      0%    |   39  |     6.2      |     4.6       |    -5.1%      |   220  |    44
Intensa+PCW+interna  |  3 |       75      |       62      |      0%    |   42  |     3.2      |     2.1       |    -3.5%      |   240  |    50
Intensa+PCW+interna  |  4 |       80      |       67      |      0%    |   52  |     0.5      |     0.4       |    -1.5%      |   262  |    50

Normal+PCW+interna   |  0 |       40      |       24      |     57%    |   35  |     0.0      |     0.0       |    -9.6%      |   184  |    25
Normal+PCW+interna   |  1 |       51      |       34      |     42%    |   35  |     0.0      |     0.0       |    -7.5%      |   191  |    24
Normal+PCW+interna   |  2 |       69      |       53      |      0%    |   44  |     0.0      |     0.0       |    -3.1%      |   221  |    42
Normal+PCW+interna   |  3 |       85      |       73      |      0%    |   49  |     0.0      |     0.0       |    -1.6%      |   237  |    49
Normal+PCW+interna   |  4 |       98      |       88      |      0%    |   42  |     0.0      |     0.0       |    -2.1%      |   230  |    40

Gestión+PCW+interna  |  0 |       51      |       40      |      1%    |   37  |     0.5      |     0.4       |    -6.0%      |   202  |    35
Gestión+PCW+interna  |  1 |       55      |       47      |      0%    |   40  |     0.5      |     0.4       |    -4.4%      |   217  |    33
Gestión+PCW+interna  |  2 |       62      |       51      |      0%    |   41  |     1.2      |     0.8       |    -4.0%      |   225  |    40
Gestión+PCW+interna  |  3 |       76      |       64      |      0%    |   42  |     2.3      |     1.6       |    -2.9%      |   235  |    43
Gestión+PCW+interna  |  4 |       81      |       67      |      0%    |   51  |     0.7      |     0.4       |    -1.5%      |   262  |    56

Intensa+todo+amist.  |  0 |       61      |       57      |     16%    |   24  |     9.0      |     7.6       |    -9.3%      |   178  |    29
Intensa+todo+amist.  |  1 |       67      |       60      |      7%    |   31  |     9.2      |     6.4       |    -7.2%      |   196  |    29
Intensa+todo+amist.  |  2 |       75      |       66      |      0%    |   36  |     7.2      |     5.2       |    -5.5%      |   208  |    35
Intensa+todo+amist.  |  3 |       76      |       65      |      0%    |   40  |     4.7      |     3.2       |    -3.9%      |   228  |    36
Intensa+todo+amist.  |  4 |       81      |       68      |      0%    |   41  |     2.8      |     1.8       |    -3.1%      |   240  |    40

```

## Conclusión
- El valor (+4 de recuperación por nivel) **no es bajo**: como se recupera más cuanto más cansado está el jugador, cada +4 diario sube la energía de equilibrio unos 27 puntos.
- Con solo la liga y Intensa basta el nivel 1–2 (sobrecargas 5,3 → 1,0 → 0).
- Con PCW y liga interna cada día en Intensa hace falta el nivel 3–4: sobrecargas 9,7 → 0,5 por temporada, +75 puntos de skill del equipo y la penalización en liga de −8 % a −1,5 %.
- En Normal con PCW e interna diarios, sin sala se juega la liga con ~24 de energía (−9,6 %); con nivel 2 ya con 53.
- No se cambia el valor.
