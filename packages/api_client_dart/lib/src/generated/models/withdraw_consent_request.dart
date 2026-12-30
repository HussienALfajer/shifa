// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'withdraw_consent_request.g.dart';

@JsonSerializable()
class WithdrawConsentRequest {
  const WithdrawConsentRequest({
    required this.commandId,
    required this.expectVersion,
    required this.onValue,
    required this.reason,
  });

  factory WithdrawConsentRequest.fromJson(Map<String, Object?> json) =>
      _$WithdrawConsentRequestFromJson(json);

  final String commandId;
  final int expectVersion;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  @JsonKey(includeIfNull: true)
  final String? reason;

  Map<String, Object?> toJson() => _$WithdrawConsentRequestToJson(this);
}
