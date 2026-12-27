# Can the queue ignore what a rescuer could leave blank to jump ahead (photos, video, description length, fee)? Same folds as caregap.py.
import sys, json, numpy as np
exec(open('caregap.py').read().split("P = {k:")[0])
drop = ['log_photos', 'video', 'log_desc', 'fee_any', 'log_fee']; F = [c for c in X if c not in drop]
def oof(cols): 
    p = np.zeros(len(y))
    for a, b in folds: p[b] = hgb().fit(X[cols].iloc[a], y[a]).predict_proba(X[cols].iloc[b])[:, 1]
    return p
P = {'full': oof(list(X)), 'facts': oof(F)}; pr = np.zeros(len(y))
for k in range(5): pr[rnd == k] = hgb().fit(X[F][rnd != k], y[rnd != k]).predict_proba(X[F][rnd == k])[:, 1]
ids = [v.values for _, v in pd.Series(range(len(y))).groupby(g)]; B = [np.concatenate([ids[i] for i in rng.integers(0, len(ids), len(ids))]) for _ in range(300)]
ci = lambda fn: [round(float(v), 4) for v in np.percentile([fn(b) for b in B], [2.5, 97.5])]
p = P['facts']; R = {k: dict(auc=round(roc_auc_score(y, v), 4), ci=ci(lambda b: roc_auc_score(y[b], v[b])), brier=round(brier_score_loss(y, v), 4)) for k, v in P.items()}
R['facts_random_split_auc'] = round(roc_auc_score(y, pr), 4); R['full_minus_facts_ci'] = ci(lambda b: roc_auc_score(y[b], P['full'][b]) - roc_auc_score(y[b], p[b]))
gap = ((d.Vaccinated == 2) | (d.Dewormed == 2) | ((d.Sterilized == 2) & (d.Age >= 6))).values; gi = np.where(gap)[0]; n = int(.2*len(gi))
R['top_fifth_all_gaps'] = {k: round(y[gi[np.argsort(-v[gi])[:n]]].mean(), 4) for k, v in P.items()}
q10 = pd.qcut(p, 10, labels=False); R['calibration'] = [[round(p[q10 == i].mean(), 3), round(y[q10 == i].mean(), 3)] for i in range(10)]
R['auc_by_group'] = {k: [int(m.sum()), round(y[m].mean(), 3), round(p[m].mean(), 3), round(roc_auc_score(y[m], p[m]), 3)] for k, m in {'dogs': d.Type.eq(1).values, 'cats': d.Type.eq(2).values, 'under 3m': d.Age.lt(3).values, '3-11m': d.Age.between(3, 11).values, '12m+': d.Age.ge(12).values, 'other states': (~d.State.isin([41326, 41401])).values, 'no photo': d.PhotoAmt.eq(0).values}.items()}
s = gap & (d.Quantity == 1).values; q = pd.DataFrame(dict(y=y, p=p, g=g))[s].sort_values('p', ascending=False); n = int(.2*len(q))
for cap in (None, 2): z = (q if cap is None else q[q.groupby('g').cumcount() < cap]).head(n); R[f'single_cap_{cap}'] = [n, round(z.y.mean(), 4), int(z.g.nunique())]
R['single_base'] = round(q.y.mean(), 4); json.dump(R, open('facts.json', 'w'), indent=1); print(json.dumps(R))
