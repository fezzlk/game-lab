"""TsumoAI の点数計算で、河ビートの役・符・点数のテスト用の期待値を作る。

使い方（TsumoAI のリポジトリが ~/repos/TsumoAI にあり、venv がある前提）:
  ~/repos/TsumoAI/venv/bin/python tools/gen_tsumoai_fixtures.py ~/repos/TsumoAI tests/fixtures/tsumoai_scores.json

牌の表記は TsumoAI と同じ（1m〜9s、E S W N、P=白 F=發 C=中）。手は門前のみ。
"""
import json
import sys

sys.path.insert(0, sys.argv[1])
from app.schemas import ContextInput, HandInput, RuleSet  # noqa: E402
from app.scoring.calculator import score_hand_shape  # noqa: E402


def T(s: str) -> list[str]:
    """'234m567p' や 'EEE' を牌の列にする"""
    out, digits = [], []
    for ch in s:
        if ch.isdigit():
            digits.append(ch)
        elif ch in "mps":
            out += [d + ch for d in digits]
            digits = []
        else:
            out.append(ch)
    return out


# (名前, 手14枚, 和了牌, ツモ/ロン, 自風, 立直, 一発, ドラ表示牌, 裏ドラ表示牌, 赤ドラ枚数)
CASES = [
    ("平和ツモ断幺九", "234m567p345678s22p", "8s", "tsumo", "S", False, False, "1m", "", 0),
    ("平和ロン立直", "234m567p345678s22p", "8s", "ron", "W", True, False, "", "", 0),
    ("役牌中ツモ辺張", "123m456p789sCCC55s", "3m", "tsumo", "S", False, False, "", "", 0),
    ("七対子ツモ", "1133m5577p99sEEPP", "P", "tsumo", "S", False, False, "", "", 0),
    ("七対子ドラ赤", "2255m4455p66s88sNN", "N", "tsumo", "S", False, False, "4p", "", 1),
    ("国士無双", "119m19p19sESWNPFC", "C", "tsumo", "S", False, False, "", "", 0),
    ("国士無双十三面", "19m19p19sESWNPFCC", "C", "tsumo", "S", False, False, "", "", 0),
    ("清一色一気通貫", "123456789555m22m", "2m", "tsumo", "S", False, False, "", "", 0),
    ("純正九蓮宝燈", "11123455678999m", "5m", "tsumo", "S", False, False, "", "", 0),
    ("九蓮宝燈", "11122345678999m", "4m", "tsumo", "S", False, False, "", "", 0),
    ("四暗刻", "111m333p555s99sEEE", "E", "tsumo", "S", False, False, "", "", 0),
    ("四暗刻単騎", "111m333p555sEEE99s", "9s", "tsumo", "S", False, False, "", "", 0),
    ("大三元", "PPPFFFCCC123m55p", "5p", "tsumo", "S", False, False, "", "", 0),
    ("小三元", "PPPFFFCC123m456p", "3m", "tsumo", "S", False, False, "", "", 0),
    ("字一色七対子", "EESSWWNNPPFFCC", "C", "tsumo", "S", False, False, "", "", 0),
    ("緑一色", "234234666888sFF", "F", "tsumo", "S", False, False, "", "", 0),
    ("清老頭ロン", "111999m111999p11s", "9p", "ron", "W", True, False, "", "", 0),
    ("小四喜", "EEESSSWWWNN123m", "3m", "tsumo", "S", False, False, "", "", 0),
    ("大四喜ロン", "EEESSSWWWNNN55m", "N", "ron", "W", True, False, "", "", 0),
    ("一気通貫ツモ", "123456789p345s77m", "4p", "tsumo", "S", False, False, "", "", 0),
    ("三色同順立直ツモ", "234m234p234678s55m", "2s", "tsumo", "S", True, False, "", "", 0),
    ("一盃口ツモ", "223344m567p789s55s", "2m", "tsumo", "S", False, False, "", "", 0),
    ("二盃口ツモ", "223344m556677p99s", "9s", "tsumo", "S", False, False, "", "", 0),
    ("対々和三暗刻ロン", "111m444p777s99m555s", "5s", "ron", "W", True, False, "", "", 0),
    ("三色同刻三暗刻ツモ", "222456m222p222s88p", "6m", "tsumo", "S", False, False, "", "", 0),
    ("混全帯么九場風", "123m789p111sEEE99m", "7p", "tsumo", "S", False, False, "", "", 0),
    ("純全帯么九", "123789m123p999s11s", "3p", "tsumo", "S", False, False, "", "", 0),
    ("混一色自風", "234567888m11mSSS", "7m", "tsumo", "S", False, False, "", "", 0),
    ("混老頭七対子", "1199m1199p11sEENN", "N", "tsumo", "S", False, False, "", "", 0),
    ("跳満立直平和ドラ赤", "234m567p345678s22p", "8s", "tsumo", "S", True, False, "1m6p", "", 1),
    ("立直一発裏ドラ", "234m567p345678s22p", "8s", "tsumo", "S", True, True, "", "1p", 0),
    ("数え役満", "123456789555m22m", "2m", "tsumo", "S", True, True, "4m", "", 0),
    ("嵌張ロン40符", "111m456p789s22s456p", "5p", "ron", "W", True, False, "", "", 0),
    ("役牌雀頭と么九暗刻ツモ40符", "234m678p999sPP123s", "2s", "tsumo", "S", True, False, "", "", 0),
    ("相手立直ツモ", "345m678p234s99s567p", "7p", "tsumo", "W", True, False, "9s", "", 0),
    ("相手立直中ロン", "CCC234m678p345s11m", "1m", "ron", "W", True, False, "2m", "", 0),
    ("双碰ツモ白", "PPP345m678p123s99s", "P", "tsumo", "S", False, False, "", "", 0),
    ("単騎ツモ", "234m456p678s345s55m", "5m", "tsumo", "S", True, False, "", "", 1),
]

rules = RuleSet(aka_ari=True, kuitan_ari=True, double_yakuman_ari=True, kazoe_yakuman_ari=True, renpu_fu=4)
out = []
for name, tiles, win, wt, seat, riichi, ippatsu, dora, ura, aka in CASES:
    closed = T(tiles)
    assert len(closed) == 14, (name, len(closed))
    assert win in closed, (name, win)
    hand = HandInput(closed_tiles=closed, melds=[], win_tile=win)
    ctx = ContextInput(
        win_type=wt, is_dealer=False, round_wind="E", seat_wind=seat, riichi=riichi, ippatsu=ippatsu,
        haitei=False, houtei=False, rinshan=False, chankan=False,
        dora_indicators=T(dora), ura_dora_indicators=T(ura), aka_dora_count=aka,
    )
    r = score_hand_shape(hand, ctx, rules)
    out.append({
        "name": name, "tiles": closed, "win": win, "winType": wt, "seat": seat, "riichi": riichi, "ippatsu": ippatsu,
        "dora": T(dora), "ura": T(ura), "aka": aka,
        "expect": {
            "han": r.han, "fu": r.fu, "label": r.point_label,
            "yaku": sorted([[y.name, y.han] for y in r.yaku]),
            "yakuman": sorted(r.yakuman),
            "dora": r.dora.dora, "akaDora": r.dora.aka_dora, "uraDora": r.dora.ura_dora,
            "ron": r.points.ron, "tsumoDealer": r.points.tsumo_dealer_pay, "tsumoNonDealer": r.points.tsumo_non_dealer_pay,
            "total": r.payments.hand_points_received,
        },
    })
with open(sys.argv[2], "w") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print(f"wrote {len(out)} cases")
