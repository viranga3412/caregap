# Cost and fairness of the funding queue (out-of-fold boosting scores, grouped by rescuer). Prices: SPCA Selangor list, Dec 2026.
import sys, numpy as np, pandas as pd
src = open('caregap.py').read().split("P = {k:")[0]; exec(src)
p = np.zeros(len(y))
for a, b in folds: p[b] = hgb().fit(X.iloc[a], y[a]).predict_proba(X.iloc[b])[:, 1]
one = d.Quantity == 1; v = (d.Vaccinated == 2)*50; w = (d.Dewormed == 2)*5; s = ((d.Sterilized == 2) & (d.Age >= 6))*np.where(d.Type == 1, 180, 120)
c = v + w + s; k = (one & (c > 0)).values; q = pd.DataFrame(dict(y=y, p=p, c=c, g=g))[k].sort_values('p', ascending=False)
print('single-pet listings with a gap', len(q), 'of', int(one.sum()), 'cost mean', round(q.c.mean(), 1), 'median', q.c.median(), 'total RM', int(q.c.sum()))
print('share fully covered by RM55 or less', round((q.c <= 55).mean(), 3), 'basket counts', q.c.value_counts().head(6).to_dict())
n = int(.2*len(q))
for cap in (None, 5, 2, 1):
    z = q if cap is None else q[q.groupby('g').cumcount() < cap]; z = z.head(n)
    print('cap', cap, 'n', len(z), 'long-stay rate', round(z.y.mean(), 4), 'rescuers', z.g.nunique(), 'top10 rescuers share', round(z.g.value_counts().head(10).sum()/len(z), 3), 'cost', int(z.c.sum()), 'mean', round(z.c.mean(), 1))
print('base long-stay rate', round(q.y.mean(), 4))
r = np.array([q.y.values[np.random.default_rng(i).permutation(len(q))[:n]].mean() for i in range(200)]); print('random queue 95%', np.percentile(r, [2.5, 97.5]).round(4))
cheap = q.sort_values('c', kind='stable').head(n); print('cheapest-first queue', round(cheap.y.mean(), 4))
