// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_remap_final.dart';
import 'offline_remap_number.dart';
import 'offline_remap_token.dart';

part 'offline_remaps.g.dart';

@JsonSerializable()
class OfflineRemaps {
  const OfflineRemaps({
    this.fileNumber,
    this.invoiceNumber,
    this.publicToken,
    this.receiptNumber,
    this.ticketNumber,
  });

  factory OfflineRemaps.fromJson(Map<String, Object?> json) =>
      _$OfflineRemapsFromJson(json);

  @JsonKey(includeIfNull: false)
  final OfflineRemapNumber? fileNumber;
  @JsonKey(includeIfNull: false)
  final OfflineRemapFinal? invoiceNumber;
  @JsonKey(includeIfNull: false)
  final OfflineRemapToken? publicToken;
  @JsonKey(includeIfNull: false)
  final OfflineRemapFinal? receiptNumber;
  @JsonKey(includeIfNull: false)
  final OfflineRemapNumber? ticketNumber;

  Map<String, Object?> toJson() => _$OfflineRemapsToJson(this);
}
