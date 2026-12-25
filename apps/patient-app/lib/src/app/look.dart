import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/app_gate.dart';

/// Light or dark, whatever the phone is; null: as the phone.
final lookProvider = NotifierProvider<Look, Brightness?>(Look.new);

/// See [lookProvider]. Kept on this phone alone.
class Look extends Notifier<Brightness?> {
  static const _name = 'look';

  @override
  Brightness? build() {
    final store = ref.watch(appGateProvider.select((state) => state.store));
    store?.meta(_name).then((kept) {
      if (!ref.mounted) return;
      state = Brightness.values.where((look) => look.name == kept).firstOrNull;
    }).ignore();
    // While the store is changed the look stays.
    return stateOrNull;
  }

  /// Changes it.
  Future<void> choose(Brightness? look) async {
    state = look;
    await ref.read(storeProvider).setMeta(_name, look?.name ?? '');
  }
}
