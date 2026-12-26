// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'offline_notice_code.dart';

part 'offline_notice.g.dart';

@JsonSerializable()
class OfflineNotice {
  const OfflineNotice({required this.code, this.credit, this.owed});

  factory OfflineNotice.fromJson(Map<String, Object?> json) =>
      _$OfflineNoticeFromJson(json);

  final OfflineNoticeCode code;
  @JsonKey(includeIfNull: false)
  final Money? credit;
  @JsonKey(includeIfNull: false)
  final Money? owed;

  Map<String, Object?> toJson() => _$OfflineNoticeToJson(this);
}
