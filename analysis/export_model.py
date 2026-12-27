# Usage: python export_model.py train.csv out   (run next to caregap.py)
# Trains the writeup's boosting model on all training listings and exports it as plain JSON trees, with parity cases for the JavaScript version.
import sys, json, numpy as np, pandas as pd
exec(open('caregap.py').read().split("P = {k:")[0])
X = X.drop(columns=['log_photos', 'video', 'log_desc', 'fee_any', 'log_fee'])   # facts about the pet only, so an empty listing cannot jump the queue
STATES = sorted(int(s) for s in d.State.unique() if (d.State == s).sum() >= 100)
m = hgb().fit(X, y); trees = []
for it in m._predictors:
    n = it[0].nodes; trees.append([[-1, float(r['value'])] if r['is_leaf'] else [int(r['feature_idx']), float(r['num_threshold']), int(r['left']), int(r['right'])] for r in n])
def feats(d): return pd.DataFrame({'dog': (d.Type == 1)*1, 'log_age': np.log1p(d.Age), 'age_u3': (d.Age < 3)*1, 'age_12p': (d.Age >= 12)*1,
  'mixed': ((d.Breed1 == 307) | (d.Breed2 > 0))*1, 'domestic_cat': d.Breed1.isin([264, 265, 266])*1, 'gender': d.Gender, 'size': d.MaturitySize, 'fur': d.FurLength,
  'vacc': d.Vaccinated, 'dew': d.Dewormed, 'ster': d.Sterilized, 'health': d.Health, 'log_qty': np.log(d.Quantity), 'fee_any': (d.Fee > 0)*1,
  'log_fee': np.log1p(d.Fee), 'log_photos': np.log1p(d.PhotoAmt), 'video': (d.VideoAmt > 0)*1, 'log_desc': np.log1p(d.Description.fillna('').str.len()),
  'color': d.Color1, 'state': d.State.where(d.State.isin(STATES), 0)})
assert (feats(d)[X.columns].values == X.values).all()
raw = lambda r: dict(type=int(r.Type), age=int(r.Age), breed1=int(r.Breed1), breed2=int(r.Breed2), gender=int(r.Gender), size=int(r.MaturitySize), fur=int(r.FurLength), vacc=int(r.Vaccinated), dew=int(r.Dewormed), ster=int(r.Sterilized), health=int(r.Health), qty=int(r.Quantity), fee=float(r.Fee), photos=int(r.PhotoAmt), video=int(r.VideoAmt), desc=len(r.Description) if isinstance(r.Description, str) else 0, color=int(r.Color1), state=int(r.State))
json.dump(dict(features=list(X.columns), states=STATES, baseline=float(np.ravel(m._baseline_prediction)[0]), trees=trees, typical=[float(v) for v in X.median()], quantiles=[float(v) for v in np.quantile(m.predict_proba(X)[:, 1], np.linspace(0, 1, 101))]), open('model.json', 'w'))
r = np.random.default_rng(3); n = 400   # made-up listings, so no dataset rows are needed to test the JavaScript version
u = pd.DataFrame(dict(Type=r.integers(1, 3, n), Age=np.minimum(255, r.exponential(12, n)).astype(int), Breed1=r.choice([307, 266, 265, 264, 1, 141], n), Breed2=r.choice([0, 0, 307], n), Gender=r.integers(1, 4, n), MaturitySize=r.integers(1, 5, n), FurLength=r.integers(1, 4, n),
  Vaccinated=r.integers(1, 4, n), Dewormed=r.integers(1, 4, n), Sterilized=r.integers(1, 4, n), Health=r.integers(1, 4, n), Quantity=r.integers(1, 8, n), Fee=r.choice([0., 50., 300.], n), PhotoAmt=r.integers(0, 12, n), VideoAmt=r.integers(0, 2, n), Description=['x'*int(k) for k in r.integers(0, 900, n)], Color1=r.integers(1, 8, n), State=r.choice(STATES + [41345, 41361], n)))
json.dump([[raw(q), float(v)] for q, v in zip(u.itertuples(), m.predict_proba(feats(u)[X.columns])[:, 1])], open('parity.json', 'w'))
print(len(trees), 'trees exported')
