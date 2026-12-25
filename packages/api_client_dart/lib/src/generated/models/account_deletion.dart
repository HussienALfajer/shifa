// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'account_deletion.g.dart';

@JsonSerializable()
class AccountDeletion {
  const AccountDeletion({
    required this.cancelled,
    required this.deletesOn,
    required this.kept,
  });

  factory AccountDeletion.fromJson(Map<String, Object?> json) =>
      _$AccountDeletionFromJson(json);

  final int cancelled;
  final DateTime deletesOn;
  final int kept;

  Map<String, Object?> toJson() => _$AccountDeletionToJson(this);
}
