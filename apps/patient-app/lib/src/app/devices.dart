import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/data/devices/devices.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The phones and browsers the account is open on; kept.
final devicesProvider =
    NotifierProvider<DevicesNotifier, Loaded<List<MyDevice>>>(
      DevicesNotifier.new,
    );

/// See [devicesProvider].
class DevicesNotifier extends CachedNotifier<List<MyDevice>> {
  @override
  String get kind => 'devices';

  @override
  Future<Json> ask() => ref.read(devicesRepositoryProvider).list();

  /// This phone first.
  @override
  List<MyDevice> read(Json json) {
    final all = DevicesRepository.read(json);
    return [
      ...all.where((device) => device.current),
      ...all.where((device) => !device.current),
    ];
  }

  /// Ends the device [id]: it erases what it keeps at its next contact.
  Future<void> end(String id) async {
    await change(() => ref.read(devicesRepositoryProvider).end(id));
    if (ref.mounted) ref.read(accountProvider.notifier).refresh().ignore();
  }
}
