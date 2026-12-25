import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/inbox/inbox.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The inbox's requests.
final inboxRepositoryProvider = Provider<InboxRepository>(
  (ref) =>
      InboxRepository(ref.watch(shifaApiProvider).core, ref.watch(dioProvider)),
);

/// The newest messages; kept on the phone.
final inboxProvider = NotifierProvider<InboxNotifier, Loaded<InboxPage>>(
  InboxNotifier.new,
);

/// See [inboxProvider].
class InboxNotifier extends CachedNotifier<InboxPage> {
  /// The name of the document in the store.
  static const keptAs = 'inbox';

  @override
  String get kind => keptAs;

  @override
  Future<Json> ask() => ref.read(inboxRepositoryProvider).page();

  @override
  InboxPage read(Json json) => InboxPage.fromJson(json);

  /// Marks [id] read, or everything, and reads the inbox again.
  Future<void> readLine([String? id]) async {
    await ref.read(inboxRepositoryProvider).read(id == null ? null : [id]);
    if (!ref.mounted) return;
    ref.read(homeProvider.notifier).refresh().ignore();
    await refresh();
  }
}
