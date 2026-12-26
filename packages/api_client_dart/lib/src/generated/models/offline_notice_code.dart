// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum OfflineNoticeCode {
  @JsonValue('auto_no_show_undone')
  autoNoShowUndone('auto_no_show_undone'),
  @JsonValue('overpaid_to_credit')
  overpaidToCredit('overpaid_to_credit'),
  @JsonValue('credit_gone')
  creditGone('credit_gone'),
  @JsonValue('allocated_oldest')
  allocatedOldest('allocated_oldest'),
  @JsonValue('rate_superseded')
  rateSuperseded('rate_superseded'),
  @JsonValue('service_inactive')
  serviceInactive('service_inactive');

  const OfflineNoticeCode(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
