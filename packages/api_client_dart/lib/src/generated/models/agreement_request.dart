// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'agreement_part.dart';

part 'agreement_request.g.dart';

@JsonSerializable()
class AgreementRequest {
  const AgreementRequest({
    required this.commandId,
    required this.expectVersion,
    required this.itemIds,
    required this.perCurrency,
  });

  factory AgreementRequest.fromJson(Map<String, Object?> json) =>
      _$AgreementRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final List<String> itemIds;
  final List<AgreementPart> perCurrency;

  Map<String, Object?> toJson() => _$AgreementRequestToJson(this);
}
