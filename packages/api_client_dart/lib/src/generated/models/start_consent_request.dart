// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind.dart';

part 'start_consent_request.g.dart';

@JsonSerializable()
class StartConsentRequest {
  const StartConsentRequest({
    required this.commandId,
    required this.kind,
    required this.line,
    required this.planItemIds,
    required this.recordIds,
    this.ownPaper = false,
  });

  factory StartConsentRequest.fromJson(Map<String, Object?> json) =>
      _$StartConsentRequestFromJson(json);

  final String commandId;
  final ConsentKind kind;
  @JsonKey(includeIfNull: true)
  final String? line;
  final bool ownPaper;
  final List<String> planItemIds;
  final List<String> recordIds;

  Map<String, Object?> toJson() => _$StartConsentRequestToJson(this);
}
