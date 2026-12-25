// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'push_receipts.g.dart';

@JsonSerializable()
class PushReceipts {
  const PushReceipts({required this.messageIds});

  factory PushReceipts.fromJson(Map<String, Object?> json) =>
      _$PushReceiptsFromJson(json);

  final List<String> messageIds;

  Map<String, Object?> toJson() => _$PushReceiptsToJson(this);
}
