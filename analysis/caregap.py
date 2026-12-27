# CareGap: who waits longest, and does care status change it? Grouped CV by rescuer, baselines, calibration, adjusted effects.
import sys, json, glob, numpy as np, pandas as pd, warnings; warnings.filterwarnings('ignore')
from sklearn.model_selection import GroupKFold
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier as HGB
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss
f = sys.argv[1]; out = sys.argv[2]; d = pd.read_csv(f); rng = np.random.default_rng(0)
y = (d.AdoptionSpeed == 4).astype(int).values; g = d.RescuerID.values   # 4 = still listed after 100 days
X = pd.DataFrame({'dog': (d.Type == 1)*1, 'log_age': np.log1p(d.Age), 'age_u3': (d.Age < 3)*1, 'age_12p': (d.Age >= 12)*1,
  'mixed': ((d.Breed1 == 307) | (d.Breed2 > 0))*1, 'domestic_cat': d.Breed1.isin([264, 265, 266])*1, 'gender': d.Gender, 'size': d.MaturitySize, 'fur': d.FurLength,
  'vacc': d.Vaccinated, 'dew': d.Dewormed, 'ster': d.Sterilized, 'health': d.Health, 'log_qty': np.log(d.Quantity), 'fee_any': (d.Fee > 0)*1,
  'log_fee': np.log1p(d.Fee), 'log_photos': np.log1p(d.PhotoAmt), 'video': (d.VideoAmt > 0)*1, 'log_desc': np.log1p(d.Description.fillna('').str.len()),
  'color': d.Color1, 'state': d.State.where(d.State.map(d.State.value_counts()) >= 100, 0)})
cat = ['gender', 'size', 'fur', 'vacc', 'dew', 'ster', 'health', 'color', 'state']; num = [c for c in X if c not in cat]
lr = lambda: make_pipeline(ColumnTransformer([('n', StandardScaler(), num), ('c', OneHotEncoder(handle_unknown='ignore'), cat)]), LogisticRegression(C=.3, max_iter=2000))
hgb = lambda: HGB(max_iter=250, learning_rate=.04, max_leaf_nodes=12, min_samples_leaf=40, l2_regularization=5, random_state=0)
folds = list(GroupKFold(5, shuffle=True, random_state=7).split(X, y, g)); rnd = rng.permutation(len(y)) % 5
P = {k: np.zeros(len(y)) for k in ['age_rule', 'logistic', 'boosting', 'boosting_random_split']}
for a, b in folds:
    m = LogisticRegression().fit(X[['log_age', 'dog']].iloc[a], y[a]); P['age_rule'][b] = m.predict_proba(X[['log_age', 'dog']].iloc[b])[:, 1]
    P['logistic'][b] = lr().fit(X.iloc[a], y[a]).predict_proba(X.iloc[b])[:, 1]; P['boosting'][b] = hgb().fit(X.iloc[a], y[a]).predict_proba(X.iloc[b])[:, 1]
for k in range(5): P['boosting_random_split'][rnd == k] = hgb().fit(X[rnd != k], y[rnd != k]).predict_proba(X[rnd == k])[:, 1]
P['blend'] = (P['logistic'] + P['boosting'])/2
def top(p, q=.2): i = np.argsort(-p)[:int(len(p)*q)]; return y[i].mean()
ids = pd.Series(range(len(y))).groupby(g).apply(np.array).tolist()
B = [np.concatenate([ids[i] for i in rng.integers(0, len(ids), len(ids))]) for _ in range(300)]
ci = lambda fn: [round(float(v), 4) for v in np.percentile([fn(b) for b in B], [2.5, 97.5])]
R = {'n': len(y), 'rescuers': len(ids), 'base_rate': round(y.mean(), 4), 'models': {}}
for k, p in P.items(): R['models'][k] = dict(auc=round(roc_auc_score(y, p), 4), auc_ci=ci(lambda b: roc_auc_score(y[b], p[b])), ap=round(average_precision_score(y, p), 4), brier=round(brier_score_loss(y, p), 4), top20_rate=round(top(p), 4))
R['boosting_minus_age_auc_ci'] = ci(lambda b: roc_auc_score(y[b], P['boosting'][b]) - roc_auc_score(y[b], P['age_rule'][b]))
p = P['boosting']; q = pd.qcut(p, 10, labels=False); R['calibration'] = [[round(p[q == i].mean(), 3), round(y[q == i].mean(), 3)] for i in range(10)]
R['auc_by_group'] = {n: [int(m.sum()), round(y[m].mean(), 3), round(p[m].mean(), 3), round(roc_auc_score(y[m], p[m]), 3)] for n, m in {
  'dogs': d.Type.eq(1).values, 'cats': d.Type.eq(2).values, 'under 3m': d.Age.lt(3).values, '3-11m': d.Age.between(3, 11).values, '12m+': d.Age.ge(12).values,
  'groups (qty>1)': d.Quantity.gt(1).values, 'Selangor': d.State.eq(41326).values, 'KL': d.State.eq(41401).values, 'other states': (~d.State.isin([41326, 41401])).values, 'no photo': d.PhotoAmt.eq(0).values}.items()}
# adjusted association of care status with a long stay: cross-fitted AIPW, yes(1) vs no(2), clustered by rescuer
R['care'] = {}
for c, n in [('vacc', 'vaccinated'), ('dew', 'dewormed'), ('ster', 'sterilised')]:
    s = X[c].isin([1, 2]).values & (d.Quantity == 1).values; Z = X[s].drop(columns=[c]).reset_index(drop=True); t = (X[c][s] == 1).astype(int).values; Y = y[s]; G = g[s]; e = np.zeros(len(t)); m1 = e.copy(); m0 = e.copy()
    for a, b in GroupKFold(5).split(Z, t, G):
        e[b] = hgb().fit(Z.iloc[a], t[a]).predict_proba(Z.iloc[b])[:, 1]
        for v, m in ((1, m1), (0, m0)): aa = a[t[a] == v]; m[b] = hgb().fit(Z.iloc[aa], Y[aa]).predict_proba(Z.iloc[b])[:, 1]
    k = (e > .05) & (e < .95); psi = (m1 - m0 + t*(Y - m1)/e.clip(.05, .95) - (1 - t)*(Y - m0)/(1 - e.clip(.05, .95)))
    S = pd.DataFrame({'g': G[k], 'v': psi[k]}).groupby('g').v.agg(['sum', 'size']).values
    bs = [(lambda z: z[:, 0].sum()/z[:, 1].sum())(S[rng.integers(0, len(S), len(S))]) for _ in range(1000)]
    R['care'][n] = dict(n=int(k.sum()), raw=round(Y[t == 1].mean() - Y[t == 0].mean(), 4), adjusted=round(psi[k].mean(), 4), ci=[round(float(v), 4) for v in np.percentile(bs, [2.5, 97.5])])
# the funding queue: listings with a confirmed missing item, ranked by predicted long stay
gap = ((d.Vaccinated == 2) | (d.Dewormed == 2) | ((d.Sterilized == 2) & (d.Age >= 6))).values; unk = ((d.Vaccinated == 3) | (d.Dewormed == 3) | (d.Sterilized == 3)).values
R['gap'] = dict(share_gap=round(gap.mean(), 4), share_unknown=round(unk.mean(), 4), long_unknown=round(y[unk].mean(), 4), long_known=round(y[~unk].mean(), 4), not_vacc=round((d.Vaccinated == 2).mean(), 4), not_dew=round((d.Dewormed == 2).mean(), 4), not_ster_6m=int(((d.Sterilized == 2) & (d.Age >= 6)).sum()), n_6m=int((d.Age >= 6).sum()))
gi = np.where(gap)[0]; k = int(.2*len(gi)); R['queue_top20'] = {n: round(y[gi[np.argsort(-P[n][gi])[:k]]].mean(), 4) for n in ['age_rule', 'logistic', 'boosting', 'blend']}; R['queue_random'] = round(y[gi].mean(), 4); R['queue_n'] = [len(gi), k]
json.dump(R, open(out, 'w'), indent=1); print(json.dumps(R))
print('vaccinated share by age band', {n: round((d.Vaccinated[m] == 1).mean(), 3) for n, m in {'under 3m': d.Age < 3, '3-11m': d.Age.between(3, 11), '12m+': d.Age >= 12}.items()})
